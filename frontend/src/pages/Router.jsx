import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { Icon } from "leaflet";
import { useRouteContext } from "../context/RouteContext";
import { useRoute } from "../hooks/useRoute";
import { fetchNodes } from "../api/routingApi";
import RoutePolylines, { MODE_COLORS } from "../components/Map/RouteLayer";
import { WeightSliders } from "../components/Controls/WeightSliders";
import "leaflet/dist/leaflet.css";

const ALGORITHMS = [
  { id: "astar", name: "A* Search", color: "#3B82F6", icon: "⚡" },
  { id: "bidir_astar", name: "Bi-A*", color: "#8B5CF6", icon: "↔" },
  { id: "bidir_bfs", name: "Bi-BFS", color: "#A855F7", icon: "↔" },
  { id: "bidir_dijkstra", name: "Bi-Dijkstra", color: "#7C3AED", icon: "↔" },
  { id: "dijkstra", name: "Dijkstra", color: "#F59E0B", icon: "◎" },
];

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

const RoutePage = () => {
  const { 
    route, 
    loading, 
    error, 
    setError,
    startNode, 
    setStartNode, 
    endNode, 
    setEndNode, 
    algorithm, 
    setAlgorithm,
    astarMeta,
    biMeta,
    dijkstraMeta,
    weights
  } = useRouteContext();
  const { findRoute } = useRoute();
  
  const [nodes, setNodes] = useState([]);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    const loadNodes = async () => {
      console.log("[Router] Fetching nodes...");
      const result = await fetchNodes();
      console.log("[Router] fetchNodes result:", result);
      if (result.data?.nodes?.length > 0) {
        console.log("[Router] Loaded", result.data.nodes.length, "nodes");
        setNodes(result.data.nodes);
      } else {
        console.log("[Router] No nodes loaded, data:", result.data);
      }
    };
    loadNodes();
  }, []);

  const nodeIdSet = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const startValid = startNode != null && nodeIdSet.has(startNode);
  const endValid = endNode != null && nodeIdSet.has(endNode);

  // Auto-clear stale selections (e.g. from previous dataset/session)
  useEffect(() => {
    if (nodes.length === 0) return;
    if (startNode != null && !nodeIdSet.has(startNode)) {
      setStartNode(null);
      setError(`Previously selected start node (${startNode}) is no longer available. Please reselect.`);
    }
    if (endNode != null && !nodeIdSet.has(endNode)) {
      setEndNode(null);
      setError(`Previously selected destination node (${endNode}) is no longer available. Please reselect.`);
    }
  }, [nodes, nodeIdSet, startNode, endNode, setStartNode, setEndNode, setError]);

  useEffect(() => {
    if (route && route.length > 0) {
      setShowResults(true);
    }
  }, [route]);

  const handleFindRoute = async (e) => {
    e.preventDefault();
    if (!startNode || !endNode) {
      setError("Please select both start and destination.");
      return;
    }
    if (!startValid || !endValid) {
      setError("Selected node is no longer available in current graph. Please reselect.");
      return;
    }
    setShowResults(false);
    await findRoute({ start: startNode, end: endNode });
  };

  const getSelectedAlgorithm = () => ALGORITHMS.find(a => a.id === algorithm);

  const getMeta = () => {
    if (algorithm === "astar") return astarMeta;
    if (algorithm === "bidir_astar" || algorithm === "bidir_bfs" || algorithm === "bidir_dijkstra") return biMeta;
    if (algorithm === "dijkstra") return dijkstraMeta;
    return null;
  };

  const getMetrics = () => {
    const meta = getMeta();
    return meta?.metrics || {};
  };

  const getWalkedKm = () => {
    if (!route || route.length === 0) return 0;
    return route.reduce((acc, step) => {
      if (step?.mode !== "Walk") return acc;
      const d = Number(step?.distance_km || 0);
      return acc + (Number.isFinite(d) ? d : 0);
    }, 0);
  };

  const getNodeInfo = (nodeId) => {
    return nodes.find(n => n.id === nodeId);
  };

  const startNodeInfo = startNode ? getNodeInfo(startNode) : null;
  const endNodeInfo = endNode ? getNodeInfo(endNode) : null;

  return (
    <div className="h-screen w-screen flex flex-col lg:flex-row overflow-hidden bg-slate-900">
      {/* Sidebar - LEFT */}
      <motion.div
        initial={{ x: 0 }}
        animate={{ x: 0 }}
        className="w-full lg:w-[400px] xl:w-[450px] bg-slate-900/95 backdrop-blur-md border-r border-slate-700/50 flex flex-col order-1"
      >
        <div className="p-4 sm:p-6 border-b border-slate-700/50">
          <h1 className="text-xl sm:text-2xl font-bold text-white mb-1 sm:mb-2">Find Your Route</h1>
          <p className="text-slate-400 text-xs sm:text-sm">Select start and destination to find optimal routes</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-6">
          <form onSubmit={handleFindRoute} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-2">Starting Point</label>
              <select
                value={startNode || ""}
                onChange={(e) => setStartNode(e.target.value ? parseInt(e.target.value) : null)}
                className="w-full px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-green-500 transition-colors text-sm"
              >
                <option value="">Select Start Location</option>
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.name} ({node.mode})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-center">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-2">Destination</label>
              <select
                value={endNode || ""}
                onChange={(e) => setEndNode(e.target.value ? parseInt(e.target.value) : null)}
                className="w-full px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-red-500 transition-colors text-sm"
              >
                <option value="">Select Destination</option>
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.name} ({node.mode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-2">Algorithm</label>
              <div className="flex gap-2">
                {ALGORITHMS.map((algo) => (
                  <button
                    key={algo.id}
                    type="button"
                    onClick={() => setAlgorithm(algo.id)}
                    className={`flex-1 px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all flex flex-col items-center ${
                      algorithm === algo.id
                        ? "text-white"
                        : "bg-slate-800/80 border border-slate-700 text-slate-300 hover:bg-slate-700"
                    }`}
                    style={{
                      backgroundColor: algorithm === algo.id ? algo.color : undefined,
                      borderColor: algorithm === algo.id ? 'transparent' : undefined
                    }}
                  >
                    <span className="text-lg sm:text-xl mb-1">{algo.icon}</span>
                    <span className="hidden sm:inline">{algo.name}</span>
                    <span className="sm:hidden text-[10px]">{algo.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <WeightSliders />

            <button
              type="submit"
              disabled={loading || !startNode || !endNode || !startValid || !endValid}
              className="w-full px-4 sm:px-6 py-3 sm:py-4 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold shadow-lg shadow-green-500/30 hover:shadow-green-500/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm sm:text-base"
            >
              {loading ? "Searching..." : "Find Route"}
            </button>
          </form>

          <AnimatePresence>
            {showResults && route && route.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="p-3 sm:p-4 rounded-xl bg-slate-800/50 border border-slate-700">
                  <div className="flex items-center gap-2 mb-2 sm:mb-3">
                    <div 
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: getSelectedAlgorithm()?.color }}
                    />
                    <span className="text-white font-medium text-sm">{getSelectedAlgorithm()?.name}</span>
                    {getMeta() && (
                      <span className="text-slate-400 text-xs">
                        ({getMeta()?.nodes_expanded || 0} nodes)
                      </span>
                    )}
                  </div>
                  {getMeta()?.walk_cap_relaxed && (
                    <div className="mb-3 px-2.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                      ⚠ Walking cap ({getMeta()?.walk_cap_km ?? 1} km) was violated as fallback to avoid no-route.
                    </div>
                  )}
                  
                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    <div className="text-center p-2 sm:p-3 rounded-lg bg-slate-700/30">
                      <div className="text-lg sm:text-2xl font-bold text-white">{Math.round(getMetrics().total_time_mins || 0)}</div>
                      <div className="text-xs text-slate-400">min</div>
                    </div>
                    <div className="text-center p-2 sm:p-3 rounded-lg bg-slate-700/30">
                      <div className="text-lg sm:text-2xl font-bold text-white">{(getMetrics().total_price_dzd || 0).toFixed(0)}</div>
                      <div className="text-xs text-slate-400">DZD</div>
                    </div>
                    <div className="text-center p-2 sm:p-3 rounded-lg bg-slate-700/30">
                      <div className="text-lg sm:text-2xl font-bold text-white">{(getMetrics().total_co2_grams || 0).toFixed(1)}</div>
                      <div className="text-xs text-slate-400">g CO₂</div>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-slate-300">
                    Walked: <span className="font-semibold text-white">{getWalkedKm().toFixed(2)} km</span>
                  </div>
                </div>

                <div className="p-3 sm:p-4 rounded-xl bg-slate-800/50 border border-slate-700">
                  <div className="text-sm font-medium text-slate-400 mb-2 sm:mb-3">Route Summary</div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {route.slice(0, 15).map((step, idx) => (
                      <div key={idx} className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
                        <div 
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: MODE_COLORS[step.mode] || '#94A3B8' }}
                        />
                        <span className="text-slate-300 truncate flex-1">{step.name}</span>
                        <span className="text-slate-500 text-xs">{step.mode}</span>
                      </div>
                    ))}
                    {route.length > 15 && (
                      <div className="text-center text-slate-500 text-xs sm:text-sm py-2">
                        + {route.length - 15} more stops
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <div className="p-3 sm:p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm">
              {error}
            </div>
          )}
        </div>
      </motion.div>

      {/* Map - RIGHT */}
      <div className="flex-1 relative order-2">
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
          
          {startNodeInfo && (
            <Marker position={[startNodeInfo.lat, startNodeInfo.lon]} icon={startIcon}>
              <Popup>
                <div className="text-sm">
                  <div className="font-medium text-green-600">Starting Point</div>
                  <div>{startNodeInfo.name}</div>
                </div>
              </Popup>
            </Marker>
          )}
          
          {endNodeInfo && (
            <Marker position={[endNodeInfo.lat, endNodeInfo.lon]} icon={endIcon}>
              <Popup>
                <div className="text-sm">
                  <div className="font-medium text-red-600">Destination</div>
                  <div>{endNodeInfo.name}</div>
                </div>
              </Popup>
            </Marker>
          )}
          
          {route && route.length > 0 && <RoutePolylines route={route} />}
        </MapContainer>

        <div className="absolute bottom-4 left-4 right-4 sm:left-auto z-[1000] p-2 sm:p-3 rounded-lg bg-slate-900/90 backdrop-blur border border-slate-700 max-w-[280px] sm:max-w-none">
          <div className="text-xs font-medium text-slate-400 mb-2">Transport Modes</div>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            {Object.entries(MODE_COLORS).map(([mode, color]) => (
              <div key={mode} className="flex items-center gap-1.5 text-xs">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
                <span className="text-slate-300">{mode}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoutePage;