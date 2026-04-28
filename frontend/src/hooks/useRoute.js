import { fetchAStarRoute, fetchBidirectionalRoute, fetchDijkstraRoute, fetchAllAlgorithms } from "../api/routingApi";
import { useRouteContext } from "../context/RouteContext";

export const useRoute = () => {
  const {
    setRoute,
    setRouteAstar,
    setRouteBi,
    setRouteDijkstra,
    setLoading,
    setError,
    setAstarMeta,
    setBiMeta,
    setDijkstraMeta,
    weights,
    algorithm
  } = useRouteContext();

  const findRoute = async ({ start, end, customWeights, selectedAlgorithm }) => {
    setLoading(true);
    setError(null);
    const w = customWeights || weights;
    const algo = selectedAlgorithm || algorithm;

    let result;
    if (algo === "astar") {
      result = await fetchAStarRoute({ start, end, weights: w });
    } else if (algo === "bidirectional") {
      result = await fetchBidirectionalRoute({ start, end, weights: w });
    } else {
      result = await fetchDijkstraRoute({ start, end, weights: w });
    }

    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    if (result.data?.status === "success") {
      const routeSteps = result.data.route_steps || [];
      setRoute(routeSteps);
      
      const meta = {
        ...result.data.meta,
        metrics: result.data.metrics
      };

      if (algo === "astar") {
        setRouteAstar(routeSteps);
        setAstarMeta(meta);
      } else if (algo === "bidirectional") {
        setRouteBi(routeSteps);
        setBiMeta(meta);
      } else {
        setRouteDijkstra(routeSteps);
        setDijkstraMeta(meta);
      }
    } else {
      setError(result.data?.message || "No route found");
      setRoute([]);
    }

    setLoading(false);
  };

  return { findRoute };
};