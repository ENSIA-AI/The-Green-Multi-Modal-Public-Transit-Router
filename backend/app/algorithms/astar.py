from .routers import route_to_json, BaseRouter, _edge_cost, _heuristic_cost
import heapq
from collections import defaultdict
import itertools

WALK_LIMIT_M = 1_000.0
EPSILON = 1e-6

def _get_walk_metres(edge_data):
    if edge_data.get("mode", "") == "Walk":
        return float(edge_data.get("distance_km", 0.0)) * 1_000.0
    return 0.0

def _exceeds_walk_limit(cumulative_walk_m):
    return cumulative_walk_m > WALK_LIMIT_M + EPSILON

class AStarRouter(BaseRouter):
    def __init__(self, graph, node_database, mode_prefixes=None, max_speed_kmh=40.0):
        super().__init__(graph, node_database=node_database)
        self.mode_prefixes = mode_prefixes or {"Bus": 100000, "Tram": 20000, "Train": 300000}
        self.max_speed_kmh = float(max_speed_kmh)

    def find_path(self, start, end, weights):
        w_time = float(weights.get("time", 1.0))
        w_price = float(weights.get("price", 0.0))
        w_co2 = float(weights.get("co2", 0.0))

        open_heap = []
        tiebreaker = itertools.count()
        heapq.heappush(open_heap, (0.0, next(tiebreaker), start, 0.0))

        came_from = {}
        came_from_edge = {}
        g_score = defaultdict(lambda: float("inf"))
        g_score[start] = 0.0

        while open_heap:
            _, _, current, cum_walk = heapq.heappop(open_heap)
            if current == end:
                nodes_path = self._reconstruct_path(came_from, start, end)
                if not nodes_path:
                    return None
                edges_path = [(u, v, came_from_edge[v]) for u, v in zip(nodes_path, nodes_path[1:])]
                return {"nodes": nodes_path, "edges": edges_path, "total_walk_metres": round(cum_walk, 1)}

            for _, neighbor, _, data in self.graph.out_edges(current, keys=True, data=True):
                new_walk = cum_walk + _get_walk_metres(data)
                if _exceeds_walk_limit(new_walk):
                    continue
                tentative = g_score[current] + _edge_cost(data, w_time, w_price, w_co2)
                if tentative < g_score[neighbor]:
                    came_from[neighbor] = current
                    came_from_edge[neighbor] = dict(data)
                    g_score[neighbor] = tentative
                    h = _heuristic_cost(self.node_database, neighbor, end, weights, max_speed_kmh=self.max_speed_kmh)
                    f = tentative + h
                    heapq.heappush(open_heap, (f, next(tiebreaker), neighbor, new_walk))

        return None

__all__ = ["AStarRouter"]