import { createContext, useContext, useState } from "react";

const RouteContext = createContext(null);

export const RouteProvider = ({ children }) => {
  const [route, setRoute] = useState(null);
  const [routeAstar, setRouteAstar] = useState(null);
  const [routeBi, setRouteBi] = useState(null);
  const [routeDijkstra, setRouteDijkstra] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [astarMeta, setAstarMeta] = useState(null);
  const [biMeta, setBiMeta] = useState(null);
  const [dijkstraMeta, setDijkstraMeta] = useState(null);

  const [startNode, setStartNode] = useState(null);
  const [endNode, setEndNode] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [weights, setWeights] = useState({ time: 0.33, price: 0.33, co2: 0.34 });
  const [algorithm, setAlgorithm] = useState("astar");
  const [testAllAlgorithms, setTestAllAlgorithms] = useState(false);

  const clearRoutes = () => {
    setRoute(null);
    setRouteAstar(null);
    setRouteBi(null);
    setRouteDijkstra(null);
    setAstarMeta(null);
    setBiMeta(null);
    setDijkstraMeta(null);
  };

  const triggerRefresh = useState(0)[1];
  
  const refreshRoutes = () => {
    triggerRefresh(n => n + 1);
  };

  const value = {
    route,
    setRoute,
    routeAstar,
    setRouteAstar,
    routeBi,
    setRouteBi,
    routeDijkstra,
    setRouteDijkstra,
    loading,
    setLoading,
    error,
    setError,
    astarMeta,
    setAstarMeta,
    biMeta,
    setBiMeta,
    dijkstraMeta,
    setDijkstraMeta,
    startNode,
    setStartNode,
    endNode,
    setEndNode,
    userLocation,
    setUserLocation,
    weights,
    setWeights,
    algorithm,
    setAlgorithm,
    testAllAlgorithms,
    setTestAllAlgorithms,
    clearRoutes,
    refreshRoutes
  };

  return (
    <RouteContext.Provider value={value}>
      {children}
    </RouteContext.Provider>
  );
};

export const useRouteContext = () => {
  const context = useContext(RouteContext);
  if (!context) {
    throw new Error("useRouteContext must be used within a RouteProvider");
  }
  return context;
};