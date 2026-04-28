import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const fetchAStarRoute = async ({ start, end, weights }) => {
  try {
    const response = await axios.post(`${API_BASE}/api/route`, {
      start: parseInt(start),
      end: parseInt(end),
      weights: {
        time: parseFloat(weights.time),
        price: parseFloat(weights.price),
        co2: parseFloat(weights.co2),
      }
    });
    return { data: response.data, error: null };
  } catch (err) {
    if (err.response?.status === 404) {
      return { data: null, error: "No path found between these points." };
    }
    return { data: null, error: "Backend unreachable" };
  }
};

export const fetchBidirectionalRoute = async ({ start, end, weights }) => {
  try {
    const response = await axios.post(`${API_BASE}/api/route/bidirectional`, {
      start: parseInt(start),
      end: parseInt(end),
      weights: {
        time: parseFloat(weights.time),
        price: parseFloat(weights.price),
        co2: parseFloat(weights.co2),
      }
    });
    return { data: response.data, error: null };
  } catch (err) {
    if (err.response?.status === 404) {
      return { data: null, error: "No path found between these points." };
    }
    return { data: null, error: "Backend unreachable" };
  }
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
    return { data: response.data, error: null };
  } catch (err) {
    if (err.response?.status === 404) {
      return { data: null, error: "No path found between these points." };
    }
    return { data: null, error: "Backend unreachable" };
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

export const fetchNodes = async () => {
  try {
    console.log("[API] Fetching from:", `${API_BASE}/api/nodes`);
    const response = await axios.get(`${API_BASE}/api/nodes`);
    console.log("[API] Nodes response:", response.status, response.data?.nodes?.length);
    return { data: response.data, error: null };
  } catch (err) {
    console.log("[API] Error fetching nodes:", err.message);
    return { data: null, error: "Failed to fetch nodes" };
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