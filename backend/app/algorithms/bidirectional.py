import heapq
import itertools
from .routers import BaseRouter, _edge_cost

class BidirectionalRouter(BaseRouter):
    def find_path(self, start, end, weights):
        if start == end:
            return {"nodes": [start], "edges": [], "nodes_expanded": 1}
        w_t, w_p, w_c = float(weights.get("time",1)), float(weights.get("price",0)), float(weights.get("co2",0))
        t_f, t_b = itertools.count(), itertools.count()
        pq_f, pq_b = [(0.0, next(t_f), start)], [(0.0, next(t_b), end)]
        dist_f, dist_b = {start: 0.0}, {end: 0.0}
        parent_f, parent_b = {start: None}, {end: None}
        edge_f, edge_b = {}, {}
        closed_f, closed_b = set(), set()
        mu, meeting_node, nodes_expanded = float("inf"), None, 0

        while pq_f and pq_b:
            if pq_f:
                d, _, u = heapq.heappop(pq_f)
                if u not in closed_f:
                    closed_f.add(u); nodes_expanded += 1
                    if d + (pq_b[0][0] if pq_b else 0.0) >= mu: break
                    for _, v, key, data in self.graph.out_edges(u, keys=True, data=True):
                        cost = _edge_cost(data, w_t, w_p, w_c)
                        new_dist = dist_f[u] + cost
                        if new_dist < dist_f.get(v, float("inf")):
                            dist_f[v], parent_f[v], edge_f[v] = new_dist, u, dict(data)
                            heapq.heappush(pq_f, (new_dist, next(t_f), v))
                            if v in dist_b:
                                if new_dist + dist_b[v] < mu:
                                    mu, meeting_node = new_dist + dist_b[v], v
            if pq_b:
                d, _, v = heapq.heappop(pq_b)
                if v not in closed_b:
                    closed_b.add(v); nodes_expanded += 1
                    if d + (pq_f[0][0] if pq_f else 0.0) >= mu: break
                    for u, _, key, data in self.graph.in_edges(v, keys=True, data=True):
                        cost = _edge_cost(data, w_t, w_p, w_c)
                        new_dist = dist_b[v] + cost
                        if new_dist < dist_b.get(u, float("inf")):
                            dist_b[u], parent_b[u], edge_b[u] = new_dist, v, dict(data)
                            heapq.heappush(pq_b, (new_dist, next(t_b), u))
                            if u in dist_f:
                                if new_dist + dist_f[u] < mu:
                                    mu, meeting_node = new_dist + dist_f[u], u
        if meeting_node is None: return None
        path_f = []
        curr = meeting_node
        while curr is not None:
            path_f.append(curr)
            curr = parent_f.get(curr)
        path_f.reverse()
        path_b = []
        curr = parent_b.get(meeting_node)
        while curr is not None:
            path_b.append(curr)
            curr = parent_b.get(curr)
        full_nodes = path_f + path_b
        full_edges = []
        for i in range(1, len(path_f)):
            v = path_f[i]
            full_edges.append((parent_f[v], v, edge_f[v]))
        prev = meeting_node
        for v in path_b:
            full_edges.append((prev, v, edge_b[v]))
            prev = v
        return {"nodes": full_nodes, "edges": full_edges, "nodes_expanded": nodes_expanded}