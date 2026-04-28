import { useState, useEffect } from "react";
import { useRoute } from "../../hooks/useRoute";
import { useRouteContext } from "../../context/RouteContext";
import { fetchNodes } from "../../api/routingApi";

const FALLBACK_NODES = [
  { id: 1, name: "Place des Martyrs (Metro)", mode: "Train", lat: 36.7748, lon: 3.059 },
  { id: 2, name: "Ali Boumendjel", mode: "Train", lat: 36.768, lon: 3.0555 },
  { id: 3, name: "Tafourah Grande Poste", mode: "Train", lat: 36.7372, lon: 3.0433 },
  { id: 4, name: "Khelifa Boukhalfa", mode: "Train", lat: 36.7401, lon: 3.0489 },
  { id: 5, name: "1er Mai (Metro)", mode: "Train", lat: 36.7448, lon: 3.0551 },
  { id: 6, name: "Aissat Idir (Metro)", mode: "Train", lat: 36.747, lon: 3.059 },
  { id: 7, name: "Hamma", mode: "Train", lat: 36.749, lon: 3.065 },
  { id: 8, name: "Jardin d'Essais", mode: "Train", lat: 36.746, lon: 3.072 },
  { id: 9, name: "Les Fusilles", mode: "Train", lat: 36.735, lon: 3.078 },
  { id: 10, name: "Amirouche", mode: "Train", lat: 36.728, lon: 3.085 },
];

export const SearchPanel = ({ showLocationButton = false }) => {
  const { findRoute } = useRoute();
  const { loading, userLocation, setUserLocation, startNode, setStartNode, endNode, setEndNode, weights } = useRouteContext();
  const [nodes, setNodes] = useState(FALLBACK_NODES);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  useEffect(() => {
    const loadNodes = async () => {
      const result = await fetchNodes();
      if (result.data?.nodes?.length > 0) {
        setNodes(result.data.nodes);
      }
    };
    loadNodes();
  }, []);

  useEffect(() => {
    if (userLocation && nodes.length > 0) {
      const nearest = findNearestNode(userLocation.lat, userLocation.lon);
      if (nearest) {
        setStartNode(nearest.id);
      }
    }
  }, [userLocation]);

  const findNearestNode = (lat, lon) => {
    let minDist = Infinity;
    let nearest = null;
    for (const node of nodes) {
      const dist = Math.sqrt(Math.pow(node.lat - lat, 2) + Math.pow(node.lon - lon, 2));
      if (dist < minDist) {
        minDist = dist;
        nearest = node;
      }
    }
    return nearest;
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation not supported");
      return;
    }

    setLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserLocation({ lat: latitude, lon: longitude });
        setLocating(false);
      },
      (err) => {
        setLocationError(err.message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!startNode || !endNode) return;

    const start = parseInt(startNode);
    const end = parseInt(endNode);

    if (isNaN(start) || isNaN(end)) return;

    await findRoute({ start, end });
  };

  const clearSelection = () => {
    setStartNode(null);
    setEndNode(null);
    setUserLocation(null);
  };

  return (
    <form onSubmit={handleSearch} className="space-y-3">
      {showLocationButton && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="flex-1 py-2 px-3 rounded-lg bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            <svg className={`w-4 h-4 ${locating ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {locating ? "Locating..." : "Use My Location"}
          </button>
          {(startNode || endNode) && (
            <button
              type="button"
              onClick={clearSelection}
              className="py-2 px-3 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {locationError && (
        <div className="text-xs text-red-400 p-2 bg-red-500/10 rounded">{locationError}</div>
      )}

      <div className="space-y-2">
        <select
          value={startNode || ""}
          onChange={(e) => setStartNode(e.target.value ? parseInt(e.target.value) : null)}
          className="w-full px-3 py-2 rounded-lg bg-slate-800/50 border border-slate-700 text-white focus:outline-none focus:border-green-500"
        >
          <option value="">Select Start</option>
          {nodes.map((node) => (
            <option key={node.id} value={node.id}>
              {node.name} ({node.mode})
            </option>
          ))}
        </select>
        
        <select
          value={endNode || ""}
          onChange={(e) => setEndNode(e.target.value ? parseInt(e.target.value) : null)}
          className="w-full px-3 py-2 rounded-lg bg-slate-800/50 border border-slate-700 text-white focus:outline-none focus:border-red-500"
        >
          <option value="">Select Destination</option>
          {nodes.map((node) => (
            <option key={node.id} value={node.id}>
              {node.name} ({node.mode})
            </option>
          ))}
        </select>
      </div>

      <button
        type="submit"
        disabled={loading || !startNode || !endNode}
        className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:text-slate-500 text-white font-medium transition-colors"
      >
        {loading ? "Searching..." : "Find Route"}
      </button>
    </form>
  );
};