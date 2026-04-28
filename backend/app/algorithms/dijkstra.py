import heapq
from collections import defaultdict
from .routers import BaseRouter, _edge_cost


class DijkstraRouter(BaseRouter):
    """
    Dijkstra's algorithm on a weighted directed multigraph.
    Finds the shortest path using a priority queue.
    Unlike A*, this does not use a heuristic.
    """

    def find_path(self, start: int, end: int, weights: dict) -> dict | None:
        if start not in self.graph or end not in self.graph:
            return None

        if start == end:
            return {
                "nodes": [start],
                "edges": [],
                "nodes_expanded": 0,
                "algorithm": "Dijkstra"
            }

        w_time = float(weights.get("time", 1.0))
        w_price = float(weights.get("price", 0.0))
        w_co2 = float(weights.get("co2", 0.0))

        open_heap = [(0.0, start)]
        heapq.heapify(open_heap)

        came_from = {}
        came_from_edge = {}
        dist = defaultdict(lambda: float("inf"))
        dist[start] = 0.0

        nodes_expanded = 0

        while open_heap:
            current_dist, current = heapq.heappop(open_heap)

            if current_dist > dist[current]:
                continue

            nodes_expanded += 1

            if current == end:
                nodes_path = self._reconstruct_path(came_from, start, end)
                if not nodes_path:
                    return None
                edges_path = []
                for u, v in zip(nodes_path, nodes_path[1:]):
                    edges_path.append((u, v, came_from_edge[v]))
                return {
                    "nodes": nodes_path,
                    "edges": edges_path,
                    "nodes_expanded": nodes_expanded,
                    "algorithm": "Dijkstra"
                }

            for _, neighbor, _key, data in self.graph.out_edges(current, keys=True, data=True):
                tentative = dist[current] + _edge_cost(data, w_time, w_price, w_co2)
                if tentative < dist[neighbor]:
                    came_from[neighbor] = current
                    came_from_edge[neighbor] = dict(data)
                    dist[neighbor] = tentative
                    heapq.heappush(open_heap, (tentative, neighbor))

        return None


__all__ = ["DijkstraRouter"]