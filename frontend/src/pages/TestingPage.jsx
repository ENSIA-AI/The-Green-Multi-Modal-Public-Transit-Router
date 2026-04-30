import { useState, useEffect, useMemo, useRef } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from "react-leaflet";
import { Icon } from "leaflet";
import { motion } from "framer-motion";
import { useRouteContext } from "../context/RouteContext";
import { useRoute } from "../hooks/useRoute";
import { SearchPanel } from "../components/Controls/SearchPanel";
import { WeightSliders } from "../components/Controls/WeightSliders";
import { Loader } from "../components/Common/Loader";
import "leaflet/dist/leaflet.css";

const MODE_COLORS = {
  walk: "#6B7280",     // Gray - Walking
  bus: "#F97316",      // Orange - Bus
  metro: "#1E3A8A",    // Dark Blue - Metro
  train: "#1E3A8A",   // Dark Blue - Metro Train
  tram: "#1E3A8A",    // Dark Blue - Tram
  Walk: "#6B7280",
  Bus: "#F97316",
  Metro: "#1E3A8A",
  Train: "#1E3A8A",
  Tram: "#1E3A8A",
};

const ALGORITHM_COLORS = {
  astar: "#3B82F6",
  bidirectional: "#F59E0B",
  dijkstra: "#10B981",
};

const ALGORITHM_INFO = {
  astar: { name: "A* Search", color: "#3B82F6", icon: "⚡" },
  bidirectional: { name: "Bidirectional BFS", color: "#F59E0B", icon: "↔" },
  dijkstra: { name: "Dijkstra", color: "#10B981", icon: "◎" },
};

const startIcon = new Icon({
  iconUrl: "data:image/svg+xml;base64," + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#22C55E" width="32" height="32"><circle cx="12" cy="12" r="10" fill="#22C55E"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`),
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const endIcon = new Icon({
  iconUrl: "data:image/svg+xml;base64," + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#EF4444" width="32" height="32"><circle cx="12" cy="12" r="10" fill="#EF4444"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`),
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const defaultCenter = [36.7538, 3.0588];
const defaultZoom = 13;

const FitBounds = ({ positions }) => {
  const map = useMap();
  useEffect(() => {
    if (positions.length > 1) {
      map.fitBounds(positions, { padding: [48, 48] });
    }
  }, [positions, map]);
  return null;
};

const RoutePolylines = ({ route, algorithmColor, opacity = 0.5 }) => {
  if (!route || route.length < 2) return null;

  const positions = route.map((step) => [step.lat, step.lon]);

  const segments = [];
  for (let i = 0; i < route.length - 1; i++) {
    const currentStep = route[i];
    const nextStep = route[i + 1];
    const mode = nextStep.mode || currentStep.mode || "Walk";
    const segmentPositions = [
      [currentStep.lat, currentStep.lon],
      [nextStep.lat, nextStep.lon],
    ];
    segments.push({ positions: segmentPositions, mode });
  }

  return (
    <>
      <FitBounds positions={positions} />
      {route[0] && (
        <Marker position={[route[0].lat, route[0].lon]} icon={startIcon}>
          <Popup><div className="text-sm font-medium text-green-400">Start: {route[0].name}</div></Popup>
        </Marker>
      )}
      {route[route.length - 1] && (
        <Marker position={[route[route.length - 1].lat, route[route.length - 1].lon]} icon={endIcon}>
          <Popup><div className="text-sm font-medium text-red-400">End: {route[route.length - 1].name}</div></Popup>
        </Marker>
      )}
      {segments.map((segment, idx) => {
        return (
          <Polyline
            key={`${algorithmColor}-${idx}`}
            positions={segment.positions}
            pathOptions={{
              color: algorithmColor,
              weight: 4,
              opacity: opacity,
              dashArray: segment.mode === "Walk" ? "8 6" : undefined,
            }}
          />
        );
      })}
    </>
  );
};

const Legend = () => (
  <div className="absolute bottom-4 right-4 z-[1000] p-3 rounded-lg bg-slate-900/90 backdrop-blur border border-slate-700">
    <div className="text-xs font-medium text-slate-400 mb-2">Transport Mode</div>
    <div className="space-y-1">
      {Object.entries(MODE_COLORS).map(([mode, color]) => (
        <div key={mode} className="flex items-center gap-2 text-xs">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
          <span className="text-slate-300">{mode}</span>
        </div>
      ))}
    </div>
    <div className="mt-3 pt-3 border-t border-slate-700">
      <div className="text-xs font-medium text-slate-400 mb-2">Algorithms</div>
      <div className="space-y-1">
        {Object.entries(ALGORITHM_COLORS).map(([algo, color]) => (
          <div key={algo} className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
            <span className="text-slate-300">{ALGORITHM_INFO[algo].name}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const AlgorithmStatCard = ({ algoKey, route, meta }) => {
  if (!meta) return null;
  
  const info = ALGORITHM_INFO[algoKey];
  const metrics = meta?.metrics || {};
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 rounded-xl bg-slate-800/50 border border-slate-700"
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: info.color }} />
        <span className="text-lg">{info.icon}</span>
        <div className="text-sm font-medium text-white">{info.name}</div>
      </div>
      
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="p-2 rounded bg-slate-700/50">
          <div className="text-slate-400">Nodes Expanded</div>
          <div className="text-lg font-bold text-white">{meta?.nodes_expanded || 0}</div>
        </div>
        <div className="p-2 rounded bg-slate-700/50">
          <div className="text-slate-400">Stops</div>
          <div className="text-lg font-bold text-white">{route?.length || 0}</div>
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t border-slate-700">
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="text-center">
            <div className="text-slate-400">Time</div>
            <div className="text-white font-medium">{metrics?.total_time_mins?.toFixed(1) || "0"} min</div>
          </div>
          <div className="text-center">
            <div className="text-slate-400">CO₂</div>
            <div className="text-white font-medium">{metrics?.total_co2_grams?.toFixed(1) || "0"} g</div>
          </div>
          <div className="text-center">
            <div className="text-slate-400">Cost</div>
            <div className="text-white font-medium">{metrics?.total_price_dzd?.toFixed(0) || "0"} DZD</div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

const ComparisonSummary = ({ astarMeta, biMeta, dijkstraMeta }) => {
  const metas = [
    { key: "astar", meta: astarMeta, name: "A*" },
    { key: "bidirectional", meta: biMeta, name: "Bi-BFS" },
    { key: "dijkstra", meta: dijkstraMeta, name: "Dijkstra" },
  ].filter(m => m.meta);

  if (metas.length < 2) return null;

  const nodes = metas.map(m => m.meta?.nodes_expanded || 0);
  const bestIdx = nodes.indexOf(Math.min(...nodes));
  const worstIdx = nodes.indexOf(Math.max(...nodes));
  const diff = nodes[worstIdx] - nodes[bestIdx];
  const pct = nodes[worstIdx] > 0 ? ((diff / nodes[worstIdx]) * 100).toFixed(1) : 0;

  return (
    <div className="p-3 rounded-lg bg-slate-700/30 border border-slate-600">
      <div className="text-xs font-medium text-slate-400 mb-2">Efficiency Winner</div>
      <div className="flex items-center gap-2">
        <div className="text-sm text-green-400 font-medium">
          {metas[bestIdx].name} is {pct}% more efficient
        </div>
        <div className="text-xs text-slate-500">
          ({diff} fewer nodes)
        </div>
      </div>
    </div>
  );
};

export const TestingPage = () => {
  const {
    routeAstar,
    routeBi,
    routeDijkstra,
    loading,
    startNode,
    endNode,
    weights,
    astarMeta,
    biMeta,
    dijkstraMeta
  } = useRouteContext();
  const { findRoute } = useRoute();
  const prevNodesRef = useRef({ start: null, end: null, weights: null });

  useEffect(() => {
    if (startNode && endNode) {
      const prev = prevNodesRef.current;
      if (prev.start !== startNode || prev.end !== endNode || prev.weights !== JSON.stringify(weights)) {
        prevNodesRef.current = { start: startNode, end: endNode, weights: JSON.stringify(weights) };
        findRoute({ start: startNode, end: endNode });
      }
    }
  }, [startNode, endNode, weights]);

  const hasResults = routeAstar || routeBi || routeDijkstra;

  return (
    <div className="flex h-full">
      <div className="w-full lg:w-[450px] border-r border-slate-700/50 bg-slate-900/50 overflow-y-auto">
        <div className="p-4 border-b border-slate-700/50">
          <h1 className="text-xl font-bold text-white">Algorithm Testing</h1>
          <p className="text-xs text-slate-400 mt-1">Compare all algorithms automatically</p>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700">
            <h2 className="text-sm font-medium text-white mb-3">Route Settings</h2>
            <SearchPanel showLocationButton={true} />
          </div>
          
          <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700">
            <WeightSliders />
          </div>
        </div>

        {loading && (
          <div className="p-4">
            <Loader message="Computing routes..." />
          </div>
        )}

        {!loading && hasResults && (
          <div className="p-4 space-y-4">
            <ComparisonSummary 
              astarMeta={astarMeta} 
              biMeta={biMeta} 
              dijkstraMeta={dijkstraMeta} 
            />
            
            <AlgorithmStatCard algoKey="astar" route={routeAstar} meta={astarMeta} />
            <AlgorithmStatCard algoKey="bidirectional" route={routeBi} meta={biMeta} />
            <AlgorithmStatCard algoKey="dijkstra" route={routeDijkstra} meta={dijkstraMeta} />
          </div>
        )}

        {!loading && !hasResults && startNode && endNode && (
          <div className="p-4">
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30">
              <div className="text-sm text-red-300">
                No path found between these points.
              </div>
            </div>
          </div>
        )}

        {!loading && !startNode && !endNode && (
          <div className="p-4">
            <div className="flex flex-col items-center gap-4 py-12 text-center">
              <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                <circle cx="40" cy="40" r="30" stroke="#3B82F6" strokeWidth="2" strokeDasharray="4 4" />
                <circle cx="40" cy="40" r="20" stroke="#A855F7" strokeWidth="2" />
                <circle cx="40" cy="40" r="10" fill="#F59E0B" />
              </svg>
              <div className="text-sm text-slate-400">
                Select start and destination points to compare all algorithms
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 relative">
        <MapContainer
          center={defaultCenter}
          zoom={defaultZoom}
          className="w-full h-full"
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='© CARTO'
            maxZoom={19}
          />

          {routeAstar && <RoutePolylines route={routeAstar} algorithmColor={ALGORITHM_COLORS.astar} opacity={0.6} />}
          {routeBi && <RoutePolylines route={routeBi} algorithmColor={ALGORITHM_COLORS.bidirectional} opacity={0.5} />}
          {routeDijkstra && <RoutePolylines route={routeDijkstra} algorithmColor={ALGORITHM_COLORS.dijkstra} opacity={0.4} />}

          <Legend />
        </MapContainer>

        <div className="lg:hidden absolute top-4 left-4 right-4 z-[1000] space-y-2">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 rounded-xl bg-slate-900/95 backdrop-blur border border-slate-700/50"
          >
            <SearchPanel showLocationButton={true} />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default TestingPage;