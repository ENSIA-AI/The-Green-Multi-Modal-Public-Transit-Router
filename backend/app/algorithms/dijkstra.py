import heapq
import math
from .routers import BaseRouter, _edge_cost

WALK_LIMIT_M = 1_000.0

def _get_walk_metres(edge_data):
    if edge_data.get("mode", "") == "Walk":
        return float(edge_data.get("distance_km", 0.0)) * 1_000.0
    return 0.0

def _reconstruct_path(node, start, came_from):
    path = []
    current = node
    while current is not None:
        path.append(current)
        current = came_from.get(current)
        if current == start:
            path.append(start)
            break
        if current is not None and current not in came_from:
            return None
    path.reverse()
    if not path or path[0] != start:
        return None
    return path

def _build_path_response(nodes_path, edge_map, nodes_expanded):
    if not nodes_path:
        return None
    
    segments = []
    total_walk = 0.0
    
    for i in range(1, len(nodes_path)):
        u = nodes_path[i - 1]
        v = nodes_path[i]
        edge_data = edge_map.get(v, {})
        
        mode = edge_data.get("mode", "Walk")
        geometry = edge_data.get("geometry", [])
        
        # Ensure geometry is a list of [lat, lon]
        if isinstance(geometry, str):
            try:
                import json
                geometry = json.loads(geometry)
            except:
                geometry = []

        total_walk += _get_walk_metres(edge_data)
        
        segments.append({
            "from": u,
            "to": v,
            "mode": mode,
            "geometry": geometry,
            "distance": edge_data.get("distance", 0),
            "time": edge_data.get("time", 0),
            "price": edge_data.get("price", 0),
            "co2": edge_data.get("co2", 0)
        })
    
    return {
        "status": "success",
        "nodes": nodes_path,
        "segments": segments,
        "nodes_expanded": nodes_expanded,
        "algorithm": "Dijkstra",
        "total_walk_metres": round(total_walk, 1)
    }

class DijkstraRouter(BaseRouter):
    def find_path(self, start: int, end: int, weights: dict) -> dict | None:
        if start not in self.graph or end not in self.graph:
            return None
        
        if start == end:
            return {
                "nodes": [start],
                "edges": [],
                "path_geometry": [],
                "nodes_expanded": 1,
                "algorithm": "Dijkstra",
                "total_walk_metres": 0.0
            }

        w_time = max(float(weights.get("time", 1.0)), 0.01)
        w_price = max(float(weights.get("price", 0.0)), 0.0)
        w_co2 = max(float(weights.get("co2", 0.0)), 0.0)

        counter = 0
        heap = [(0.0, counter, start, 0.0)]
        heapq.heapify(heap)

        came_from = {start: None}
        edge_map = {start: {}}
        dist = {start: (0.0, 0.0)}
        
        visited = {}
        nodes_expanded = 0
        found = False

        while heap:
            cur_cost, _, current, cum_walk = heapq.heappop(heap)
            
            if current in visited:
                continue
            
            visited[current] = cum_walk
            nodes_expanded += 1
            
            if current == end:
                if cum_walk <= WALK_LIMIT_M:
                    found = True
                break

            for _, neighbor, _, edge_data in self.graph.out_edges(current, keys=True, data=True):
                new_walk = cum_walk + _get_walk_metres(edge_data)
                
                # CONSTRAINT: Total walking distance must not exceed 1000m
                if new_walk > WALK_LIMIT_M:
                    continue
                
                edge_cost = _edge_cost(edge_data, w_time, w_price, w_co2)
                
                # Add a small penalty for transfers (changing modes) to "avoid branches"
                # and prefer staying on a single continuous path
                prev_edge = edge_map.get(current, {})
                if prev_edge and prev_edge.get("mode") != edge_data.get("mode"):
                    edge_cost += 5.0  # Penalty for mode switch/transfer

                if edge_cost <= 0:
                    edge_cost = 0.0001
                
                new_cost = cur_cost + edge_cost
                
                old_cost, _ = dist.get(neighbor, (float("inf"), float("inf")))
                if new_cost < old_cost:
                    came_from[neighbor] = current
                    edge_map[neighbor]  = dict(edge_data)
                    dist[neighbor]      = (new_cost, new_walk)
                    counter += 1
                    heapq.heappush(heap, (new_cost, counter, neighbor, new_walk))

        if not found:
            return None

        nodes_path = _reconstruct_path(end, start, came_from)
        if not nodes_path:
            return None

        return _build_path_response(nodes_path, edge_map, nodes_expanded)

__all__ = ["DijkstraRouter"]