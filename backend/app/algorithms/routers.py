import heapq
import math
from collections import defaultdict
import itertools

class BaseRouter:
    def __init__(self, graph, node_database=None):
        self.graph = graph
        self.node_database = node_database or {}

    def _reconstruct_path(self, came_from, start_key, end_key):
        if end_key not in came_from: return None
        path_keys = []
        curr = end_key
        while curr is not None:
            path_keys.append(curr)
            if curr == start_key: break
            curr = came_from.get(curr)
        if not path_keys or path_keys[-1] != start_key: return None
        path_keys.reverse()
        return [k[0] for k in path_keys]

    def find_path(self, start, end, weight):
        raise NotImplementedError("Subclasses of BaseRouter must implement find_path")

def _edge_cost(edge_data, w_time, w_price, w_co2):
    return (
        w_time * float(edge_data.get("time", 0.0))
        + w_price * float(edge_data.get("price", 0.0))
        + w_co2 * float(edge_data.get("co2", 0.0))
    )

def _haversine_m(lat1, lon1, lat2, lon2):
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi, dl = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dphi/2.0)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dl/2.0)**2
    return 2.0 * r * math.asin(math.sqrt(a))

def _heuristic_cost(node_database, node_id, goal_id, weights, graph_obj=None, max_speed_kmh=40.0):
    a, b = node_database.get(node_id), node_database.get(goal_id)
    if not a or not b: return 0.0
    w_t, w_p, w_c = float(weights.get("time",1)), float(weights.get("price",0)), float(weights.get("co2",0))
    dist_km = _haversine_m(a["lat"], a["lon"], b["lat"], b["lon"]) / 1000.0
    time_est = (dist_km / max_speed_kmh) * 60.0
    min_p = float(graph_obj.graph.get("min_price_per_km", 0.0)) if graph_obj else 0.0
    min_c = float(graph_obj.graph.get("min_co2_per_km", 0.0)) if graph_obj else 0.0
    return (w_t * time_est) + (w_p * dist_km * min_p) + (w_c * dist_km * min_c)

class AStarRouter(BaseRouter):
    def __init__(self, graph, node_database, mode_prefixes=None, max_speed_kmh=40.0, max_walk_dist_m=1000):
        super().__init__(graph, node_database=node_database)
        self.max_speed_kmh, self.max_walk_dist_m = float(max_speed_kmh), float(max_walk_dist_m)

    def find_path(self, start, end, weights):
        w_t, w_p, w_c = float(weights.get("time",1)), float(weights.get("price",0)), float(weights.get("co2",0))
        start_state = (start, 0.0)
        open_heap = []
        tiebreaker = itertools.count()
        heapq.heappush(open_heap, (0.0, next(tiebreaker), start_state))
        came_from, came_from_edge = {}, {}
        g_score = defaultdict(lambda: float("inf"))
        g_score[start_state] = 0.0
        closed_set = set()
        nodes_expanded = 0
        while open_heap:
            f, _, current_state = heapq.heappop(open_heap)
            u, curr_walk = current_state
            if u == end:
                nodes_path = self._reconstruct_path(came_from, start_state, current_state)
                edges_path = []
                curr = current_state
                while curr != start_state:
                    prev = came_from[curr]
                    edges_path.append((prev[0], curr[0], came_from_edge[curr]))
                    curr = prev
                edges_path.reverse()
                return {"nodes": nodes_path, "edges": edges_path, "nodes_expanded": nodes_expanded}
            walk_bucket = int(curr_walk // 50)
            state_key = (u, walk_bucket)
            if state_key in closed_set: continue
            closed_set.add(state_key)
            nodes_expanded += 1
            for _, v, key, data in self.graph.out_edges(u, keys=True, data=True):
                is_walk = data.get("mode","").lower() == "walk"
                edge_walk = float(data.get("distance_km", 0.0) * 1000.0) if is_walk else 0.0
                new_walk = curr_walk + edge_walk
                if new_walk > self.max_walk_dist_m: continue
                new_state = (v, new_walk)
                tentative_g = g_score[current_state] + _edge_cost(data, w_t, w_p, w_c)
                if tentative_g < g_score[new_state]:
                    came_from[new_state], came_from_edge[new_state] = current_state, dict(data)
                    g_score[new_state] = tentative_g
                    h = _heuristic_cost(self.node_database, v, end, weights, self.graph, self.max_speed_kmh)
                    heapq.heappush(open_heap, (tentative_g + h, next(tiebreaker), new_state))
        return None

class DijkstraRouter(AStarRouter):
    def find_path(self, start, end, weights):
        # Dijkstra is A* with 0 heuristic
        w_t, w_p, w_c = float(weights.get("time",1)), float(weights.get("price",0)), float(weights.get("co2",0))
        start_state = (start, 0.0)
        open_heap = []
        tiebreaker = itertools.count()
        heapq.heappush(open_heap, (0.0, next(tiebreaker), start_state))
        came_from, came_from_edge = {}, {}
        g_score = defaultdict(lambda: float("inf"))
        g_score[start_state] = 0.0
        closed_set = set()
        nodes_expanded = 0
        while open_heap:
            g, _, current_state = heapq.heappop(open_heap)
            u, curr_walk = current_state
            if u == end:
                nodes_path = self._reconstruct_path(came_from, start_state, current_state)
                edges_path = []
                curr = current_state
                while curr != start_state:
                    prev = came_from[curr]
                    edges_path.append((prev[0], curr[0], came_from_edge[curr]))
                    curr = prev
                edges_path.reverse()
                return {"nodes": nodes_path, "edges": edges_path, "nodes_expanded": nodes_expanded}
            walk_bucket = int(curr_walk // 50)
            state_key = (u, walk_bucket)
            if state_key in closed_set: continue
            closed_set.add(state_key)
            nodes_expanded += 1
            for _, v, key, data in self.graph.out_edges(u, keys=True, data=True):
                is_walk = data.get("mode","").lower() == "walk"
                edge_walk = float(data.get("distance_km", 0.0) * 1000.0) if is_walk else 0.0
                new_walk = curr_walk + edge_walk
                if new_walk > self.max_walk_dist_m: continue
                new_state = (v, new_walk)
                tentative_g = g_score[current_state] + _edge_cost(data, w_t, w_p, w_c)
                if tentative_g < g_score[new_state]:
                    came_from[new_state], came_from_edge[new_state] = current_state, dict(data)
                    g_score[new_state] = tentative_g
                    heapq.heappush(open_heap, (tentative_g, next(tiebreaker), new_state))
        return None

def route_to_json(result, node_database):
    if not result: return {"status": "error", "message": "No route found."}
    edges, nodes = result.get("edges", []), result.get("nodes", [])
    total_time = sum(float(e[2].get("time", 0)) for e in edges)
    total_co2 = sum(float(e[2].get("co2", 0)) for e in edges)
    total_price = sum(float(e[2].get("price", 0)) for e in edges)
    total_dist = sum(float(e[2].get("distance_km", 0)) for e in edges)
    def n_info(nid):
        info = node_database.get(nid, {})
        return {"node_id": int(nid), "name": str(info.get("name", f"Node {nid}")), "lat": float(info.get("lat", 0)), "lon": float(info.get("lon", 0))}
    steps = [ {**n_info(nodes[0]), "mode": "Walk", "distance": 0, "time": 0, "price": 0, "co2": 0} ]
    for u, v, data in edges:
        steps.append({**n_info(v), "mode": data.get("mode","Walk"), "distance": float(data.get("distance_km",0)), "time": float(data.get("time",0)), "price": float(data.get("price",0)), "co2": float(data.get("co2",0)), "geometry": data.get("geometry")})
    return {"status": "success", "total_time": total_time, "total_co2": total_co2, "total_price": total_price, "total_distance": total_dist, "steps": steps}