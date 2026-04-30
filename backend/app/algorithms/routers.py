import heapq
import math
from collections import defaultdict


class BaseRouter:
    def __init__(self, graph, node_database=None):
        self.graph = graph
        self.node_database = node_database or {}

    def _reconstruct_path(self, came_from, start, end):
        if end not in came_from and start != end:
            return None

        path = []
        curr = end
        
        while curr is not None and curr in came_from:
            path.append(curr)
            curr = came_from.get(curr)
        
        if not path:
            return [end] if start == end else None
            
        if path[-1] != start:
            path.append(start)
        
        path.reverse()
        if path[0] != start:
            path = [start] + path
            
        if not path or path[0] != start:
            return None
            
        return path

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
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.asin(math.sqrt(a))


def _heuristic_cost(node_database, node_id, goal_id, weights, max_speed_kmh=40.0):
    a = node_database.get(node_id)
    b = node_database.get(goal_id)
    if not a or not b:
        return 0.0
    w_time = float(weights.get("time", 1.0))
    w_price = float(weights.get("price", 0.0))
    w_co2 = float(weights.get("co2", 0.0))
    
    dist_m = _haversine_m(a["lat"], a["lon"], b["lat"], b["lon"])
    speed_m_per_min = (max_speed_kmh * 1000.0) / 60.0
    if speed_m_per_min <= 0:
        return 0.0
    
    time_estimate = dist_m / speed_m_per_min
    
    avg_price_per_km = 10.0
    avg_co2_per_km = 50.0
    
    estimated_time = w_time * time_estimate
    estimated_price = w_price * (dist_m / 1000.0) * avg_price_per_km
    estimated_co2 = w_co2 * (dist_m / 1000.0) * avg_co2_per_km
    
    return estimated_time + estimated_price + estimated_co2


def _virtual_mode_and_base(node_id, mode_prefixes):
    for mode, prefix in mode_prefixes.items():
        if node_id >= prefix:
            base = node_id - prefix
            if base >= 0:
                return mode, base
    return None, None


class AStarRouter(BaseRouter):
    def __init__(self, graph, node_database, mode_prefixes=None, max_speed_kmh=40.0, max_walk_dist_m=1000):
        super().__init__(graph, node_database=node_database)
        self.mode_prefixes = mode_prefixes or {"Bus": 100000, "Tram": 200000, "Train": 300000}
        self.max_speed_kmh = float(max_speed_kmh)
        self.max_walk_dist_m = float(max_walk_dist_m)

    def find_path(self, start, end, weights):
        w_time = float(weights.get("time", 1.0))
        w_price = float(weights.get("price", 0.0))
        w_co2 = float(weights.get("co2", 0.0))

        open_heap = []
        heapq.heappush(open_heap, (0.0, start))

        came_from = {}
        came_from_edge = {}
        g_score = defaultdict(lambda: float("inf"))
        g_score[start] = 0.0

        closed_set = set()

        while open_heap:
            _, current = heapq.heappop(open_heap)
            
            if current in closed_set:
                continue
                
            closed_set.add(current)
            
            if current == end:
                nodes_path = self._reconstruct_path(came_from, start, end)
                if not nodes_path:
                    return None
                edges_path = []
                for u, v in zip(nodes_path, nodes_path[1:]):
                    edges_path.append((u, v, came_from_edge[v]))
                return {"nodes": nodes_path, "edges": edges_path}

            for _, neighbor, _key, data in self.graph.out_edges(current, keys=True, data=True):
                mode = data.get("mode", "").lower()
                if mode == "walk":
                    walk_dist = float(data.get("distance_km", 0.0) * 1000)
                    if walk_dist > self.max_walk_dist_m:
                        continue
                
                if neighbor in closed_set:
                    continue
                
                tentative = g_score[current] + _edge_cost(data, w_time, w_price, w_co2)
                if tentative < g_score[neighbor]:
                    came_from[neighbor] = current
                    came_from_edge[neighbor] = dict(data)
                    g_score[neighbor] = tentative
                    h = _heuristic_cost(
                        self.node_database, neighbor, end, weights, max_speed_kmh=self.max_speed_kmh
                    )
                    f = tentative + h
                    heapq.heappush(open_heap, (f, neighbor))

        return None


def route_to_json(result, node_database, mode_prefixes=None):
    if not result:
        return {
            "status": "error",
            "message": "No route could be found between these locations.",
        }

    mode_prefixes = mode_prefixes or {"Bus": 100000, "Tram": 200000, "Train": 300000}

    total_time = 0.0
    total_co2 = 0.0
    total_price = 0.0
    mode_distances = {}
    for _u, _v, ed in result["edges"]:
        total_time += float(ed.get("time", 0.0))
        total_co2 += float(ed.get("co2", 0.0))
        total_price += float(ed.get("price", 0.0))
        
        m = str(ed.get("mode", "walk")).lower()
        if m in ("train", "tram"):
            m = "metro"
        
        dist = float(ed.get("distance_km", 0.0))
        if m not in mode_distances:
            mode_distances[m] = 0.0
        mode_distances[m] += dist

    total_distance_km = sum(mode_distances.values())

    def node_info(nid):
        info = node_database.get(nid) or {}
        return {
            "node_id": int(nid),
            "name": str(info.get("name", f"Node {nid}")),
            "lat": float(info.get("lat", 0.0)),
            "lon": float(info.get("lon", 0.0)),
        }

    nodes = result["nodes"]
    edges = result["edges"]
    if not nodes or len(nodes) < 2:
        return {"status": "error", "message": "No route could be found between these locations."}

    steps = []
    start = nodes[0]
    s = node_info(start)
    steps.append({
        **s, 
        "mode": "Walk", 
        "instruction": f"Start at {s['name']}", 
        "time": 0.0, 
        "price": 0.0, 
        "co2": 0.0, 
        "distance_km": 0.0, 
        "geometry": [[s['lat'], s['lon']]],
        "from_node": start,
        "to_node": start
    })

    for i, (u, v, ed) in enumerate(edges):
        mode = ed.get("mode", "Walk")
        edge_time = float(ed.get("time", 0.0))
        edge_price = float(ed.get("price", 0.0))
        edge_co2 = float(ed.get("co2", 0.0))
        edge_dist = float(ed.get("distance_km", 0.0))
        edge_geometry = ed.get("geometry", None)
        
        t = node_info(v)
        
        if mode == "Walk":
            instr = f"Walk to {t['name']}"
        elif mode in ("Bus", "Tram", "Train"):
            instr = f"Ride {mode} to {t['name']}"
        else:
            instr = f"Go to {t['name']}"

        steps.append({
            **t, 
            "mode": mode, 
            "instruction": instr, 
            "time": edge_time, 
            "price": edge_price, 
            "co2": edge_co2, 
            "distance_km": edge_dist, 
            "geometry": edge_geometry,
            "from_node": u,
            "to_node": v
        })

    if len(steps) < 2:
        return {"status": "error", "message": "Insufficient steps in route."}

    segments = []
    prev_mode = None
    for step in steps:
        mode = step.get("mode", "Walk")
        is_transfer = (
            mode not in ("Walk", "Wait")
            and prev_mode is not None
            and prev_mode not in ("Walk", "Wait")
            and mode != prev_mode
        )
        segments.append({
            "from": step.get("name", ""),
            "to": "",
            "mode": mode,
            "distance_km": step.get("distance_km", 0.0),
            "is_transfer": is_transfer,
        })
        if mode not in ("Walk", "Wait"):
            prev_mode = mode

    for idx in range(len(segments) - 1):
        if segments[idx]["to"] == "":
            segments[idx]["to"] = steps[idx + 1].get("name", "")

    return {
        "status": "success",
        "metrics": {
            "total_time_mins": round(total_time, 3),
            "total_co2_grams": round(total_co2, 3),
            "total_price_dzd": round(total_price, 3),
            "total_distance_km": round(total_distance_km, 3),
        },
        "mode_distances": {k: round(v, 3) for k, v in mode_distances.items()},
        "route_steps": steps,
        "segments": segments,
    }

