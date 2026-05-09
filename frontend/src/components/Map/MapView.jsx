import { useState, useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from "react-leaflet";
import { Icon } from "leaflet";
import { motion } from "framer-motion";
import { useRouteContext } from "../../context/RouteContext";
import { SearchPanel } from "../../components/Controls/SearchPanel";
import "leaflet/dist/leaflet.css";

const MODE_COLORS = {
  Walk: "#94A3B8",
  Bus: "#F59E0B",
  Tram: "#10B981",
  Train: "#3B82F6",
};

const ALGORITHM_COLORS = {
  astar: "#3B82F6",
  bidirectional: "#A855F7",
  dijkstra: "#F59E0B",
  default: "#22C55E"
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

const RoutePolylines = ({ route, algorithmColor, showAlgorithmBadge = false }) => {
  if (!route || route.length < 2) return null;

  const positions = route.map((step) => [step.lat, step.lon]);

  const toLatLngPairs = (geom) => {
    if (!geom || !Array.isArray(geom) || geom.length === 0) return null;
    const pts = geom
      .map((coord) => (Array.isArray(coord) && coord.length >= 2 ? [coord[0], coord[1]] : null))
      .filter(Boolean);
    return pts.length ? pts : null;
  };

  const samePoint = (a, b) => {
    if (!a || !b) return false;
    const eps = 1e-10;
    return Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps;
  };

  const getSegmentPositions = (step, nextStep) => {
    // Backend stores the edge geometry on the *destination* step (nextStep).
    const edgeGeom = toLatLngPairs(nextStep.geometry) || toLatLngPairs(step.geometry);
    const currLL = step.lat && step.lon ? [step.lat, step.lon] : null;
    const nextLL = nextStep.lat && nextStep.lon ? [nextStep.lat, nextStep.lon] : null;

    if (edgeGeom && edgeGeom.length >= 2) {
      const seg = [...edgeGeom];
      if (currLL && !samePoint(seg[0], currLL)) seg.unshift(currLL);
      if (nextLL && !samePoint(seg[seg.length - 1], nextLL)) seg.push(nextLL);
      return seg;
    }

    if (currLL && nextLL) return [currLL, nextLL];
    return [];
  };

  const segments = [];
  for (let i = 0; i < route.length - 1; i++) {
    const currentStep = route[i];
    const nextStep = route[i + 1];
    const mode = nextStep.mode || currentStep.mode || "Walk";
    const segmentPositions = getSegmentPositions(currentStep, nextStep);
    segments.push({ positions: segmentPositions, mode, index: i });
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
      {segments.map((segment) => {
        const modeColor = MODE_COLORS[segment.mode] || "#94A3B8";
        const finalColor = algorithmColor || modeColor;
        return (
          <Polyline
            key={`${segment.index}-${algorithmColor}`}
            positions={segment.positions}
            pathOptions={{
              color: finalColor,
              weight: algorithmColor ? 6 : 5,
              opacity: algorithmColor ? 0.85 : 0.9,
              dashArray: segment.mode === "Walk" ? "8 6" : undefined,
            }}
          />
        );
      })}
    </>
  );
};

const Legend = ({ showAlgorithms = false }) => (
  <div className="absolute bottom-4 right-4 z-[1000] p-3 rounded-lg bg-slate-900/90 backdrop-blur border border-slate-700 max-w-[200px]">
    {showAlgorithms && (
      <div className="mb-2">
        <div className="text-xs font-medium text-slate-400 mb-1">Algorithms</div>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: ALGORITHM_COLORS.astar }} />
            <span className="text-slate-300">A* Search</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: ALGORITHM_COLORS.bidirectional }} />
            <span className="text-slate-300">Bidirectional BFS</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: ALGORITHM_COLORS.dijkstra }} />
            <span className="text-slate-300">Dijkstra</span>
          </div>
        </div>
      </div>
    )}
    <div className="text-xs font-medium text-slate-400 mb-2">Transport Mode</div>
    <div className="space-y-1">
      {Object.entries(MODE_COLORS).map(([mode, color]) => (
        <div key={mode} className="flex items-center gap-2 text-xs">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
          <span className="text-slate-300">{mode}</span>
        </div>
      ))}
    </div>
  </div>
);

const MobileTopBar = () => {
  const { startNode, endNode, loading } = useRouteContext();
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (startNode && endNode) setSearched(true);
  }, [startNode, endNode]);

  return (
    <div className="lg:hidden absolute top-4 left-4 right-4 z-[1000]">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-3 rounded-xl bg-slate-900/95 backdrop-blur border border-slate-700/50"
      >
        <SearchPanel showLocationButton={true} />
      </motion.div>
    </div>
  );
};

const MapView = () => {
  const { route, routeAstar, routeBi, routeDijkstra, testAllAlgorithms, loading } = useRouteContext();

  const displayRoute = useMemo(() => {
    if (testAllAlgorithms && routeAstar) return routeAstar;
    return route;
  }, [testAllAlgorithms, routeAstar, route]);

  return (
    <div className="relative h-full w-full">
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

        {testAllAlgorithms ? (
          <>
            {routeAstar && <RoutePolylines route={routeAstar} algorithmColor={ALGORITHM_COLORS.astar} />}
            {routeBi && <RoutePolylines route={routeBi} algorithmColor={ALGORITHM_COLORS.bidirectional} />}
            {routeDijkstra && <RoutePolylines route={routeDijkstra} algorithmColor={ALGORITHM_COLORS.dijkstra} />}
          </>
        ) : (
          <RoutePolylines route={displayRoute} />
        )}

        <Legend showAlgorithms={testAllAlgorithms} />
      </MapContainer>

      <MobileTopBar />
    </div>
  );
};

export default MapView;