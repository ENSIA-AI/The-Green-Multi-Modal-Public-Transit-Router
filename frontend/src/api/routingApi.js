import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const getApiError = (err, fallbackMessage) => {
  const status = err?.response?.status ?? null;
  const backendMessage = err?.response?.data?.message;

  if (backendMessage) {
    return {
      data: null,
      error: status ? `[${status}] ${backendMessage}` : backendMessage,
      status,
      details: err?.response?.data ?? null,
    };
  }

  if (status === 400) {
    return { data: null, error: "[400] Invalid request payload.", status, details: null };
  }
  if (status === 404) {
    return { data: null, error: "[404] No path found between these points.", status, details: null };
  }
  if (status >= 500) {
    return { data: null, error: `[${status}] Backend internal error.`, status, details: null };
  }

  if (err?.request) {
    return {
      data: null,
      error: "Backend unreachable (connection refused / CORS / server down).",
      status: null,
      details: null,
    };
  }

  return { data: null, error: fallbackMessage, status: null, details: null };
};

const postRoute = async (path, payload) => {
  try {
    const response = await axios.post(`${API_BASE}${path}`, payload);
    return { data: response.data, error: null, status: response.status, details: null };
  } catch (err) {
    return getApiError(err, "Unexpected error while requesting route.");
  }
};

export const fetchHeuristicBenchmark = async ({ start, end, weights }) => {
  return postRoute('/api/benchmark/astar-heuristics', {
    start: parseInt(start, 10),
    end: parseInt(end, 10),
    weights: {
      time: parseFloat(weights.time),
      price: parseFloat(weights.price),
      co2: parseFloat(weights.co2),
    },
  });
};

export const fetchAStarRoute = async ({ start, end, weights }) => {
  return postRoute('/api/route', {
    start: parseInt(start),
    end: parseInt(end),
    weights: {
      time: parseFloat(weights.time),
      price: parseFloat(weights.price),
      co2: parseFloat(weights.co2),
    }
  });
};

export const fetchBidirectionalRoute = async ({ start, end, weights }) => {
  return postRoute('/api/route/bidirectional', {
    start: parseInt(start),
    end: parseInt(end),
    weights: {
      time: parseFloat(weights.time),
      price: parseFloat(weights.price),
      co2: parseFloat(weights.co2),
    }
  });
};

export const fetchBidirectionalBfsRoute = async ({ start, end, weights }) => {
  return postRoute('/api/route/bidirectional/bfs', {
    start: parseInt(start),
    end: parseInt(end),
    weights: {
      time: parseFloat(weights.time),
      price: parseFloat(weights.price),
      co2: parseFloat(weights.co2),
    }
  });
};

export const fetchBidirectionalDijkstraRoute = async ({ start, end, weights }) => {
  return postRoute('/api/route/bidirectional/dijkstra', {
    start: parseInt(start),
    end: parseInt(end),
    weights: {
      time: parseFloat(weights.time),
      price: parseFloat(weights.price),
      co2: parseFloat(weights.co2),
    }
  });
};

export const fetchDijkstraRoute = async ({ start, end, weights }) => {
  try {
    const response = await axios.post(`${API_BASE}/api/route/dijkstra`, {
      start: parseInt(start),
      end: parseInt(end),
      weights: {
        time: parseFloat(weights.time),
        price: parseFloat(weights.price),
        co2: parseFloat(weights.co2),
      }
    });
    return { data: response.data, error: null, status: response.status, details: null };
  } catch (err) {
    return getApiError(err, "Unexpected error while requesting Dijkstra route.");
  }
};

export const fetchAllAlgorithms = async ({ start, end, weights }) => {
  const [astarResult, biResult, dijkstraResult] = await Promise.all([
    fetchAStarRoute({ start, end, weights }),
    fetchBidirectionalRoute({ start, end, weights }),
    fetchDijkstraRoute({ start, end, weights })
  ]);

  return {
    astar: astarResult.data,
    bidirectional: biResult.data,
    dijkstra: dijkstraResult.data,
    error: astarResult.error || biResult.error || dijkstraResult.error
  };
};

export const fetchAllBidirectionalVariants = async ({ start, end, weights }) => {
  const [astar, bfs, dijkstra] = await Promise.all([
    fetchBidirectionalRoute({ start, end, weights }),
    fetchBidirectionalBfsRoute({ start, end, weights }),
    fetchBidirectionalDijkstraRoute({ start, end, weights }),
  ]);

  return {
    bidir_astar: astar.data,
    bidir_bfs: bfs.data,
    bidir_dijkstra: dijkstra.data,
    error: astar.error || bfs.error || dijkstra.error,
  };
};

export const fetchNodes = async () => {
  try {
    console.log("[API] Fetching from:", `${API_BASE}/api/nodes`);
    const response = await axios.get(`${API_BASE}/api/nodes`);
    console.log("[API] Nodes response:", response.status, response.data?.nodes?.length);
    return { data: response.data, error: null, status: response.status, details: null };
  } catch (err) {
    console.log("[API] Error fetching nodes:", err.message);
    return getApiError(err, "Failed to fetch nodes.");
  }
};

export const getNodeCoords = async (nodeId) => {
  try {
    const response = await axios.get(`${API_BASE}/api/nodes`);
    const nodes = response.data.nodes || [];
    return nodes.find(n => n.id === parseInt(nodeId)) || null;
  } catch (err) {
    return null;
  }
};