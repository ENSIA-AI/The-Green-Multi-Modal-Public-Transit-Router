import heapq
from collections import defaultdict
from .routers import BaseRouter, _edge_cost, _normalize_weights


class BidirectionalDijkstraRouter(BaseRouter):
    """
    Weighted bidirectional Dijkstra on a directed multigraph.
    Uses normalized weighted edge cost so time/price/co2 preferences are respected.
    """

    def __init__(self, graph, node_database=None, max_total_walk_km=1.0):
        super().__init__(graph, node_database=node_database)
        self.max_total_walk_m = int(round(float(max_total_walk_km) * 1000.0))
        self.walk_cap_enabled = self.max_total_walk_m >= 0

    def find_path(self, start: int, end: int, weights: dict) -> dict | None:
        if start not in self.graph or end not in self.graph:
            return None

        if start == end:
            return {
                "nodes": [start],
                "edges": [],
                "nodes_expanded": 0,
                "meeting_node": start,
                "algorithm": "Bidirectional Dijkstra",
            }

        w_time, w_price, w_co2 = _normalize_weights(weights)

        def _walk_m(edge_data):
            mode = str(edge_data.get("mode", "Walk")).strip().lower()
            if mode != "walk":
                return 0
            dist_km = float(edge_data.get("distance_km", 0.0))
            if dist_km <= 0:
                return 0
            return int(round(dist_km * 1000.0))

        start_state = (start, 0)  # (node_id, walked_meters)
        end_state = (end, 0)      # (node_id, walked_meters)

        dist_fwd = defaultdict(lambda: float("inf"))
        dist_bwd = defaultdict(lambda: float("inf"))
        dist_fwd[start_state] = 0.0
        dist_bwd[end_state] = 0.0

        prev_fwd = {start_state: None}
        next_bwd = {end_state: None}
        edge_fwd = {}
        edge_bwd = {}

        pq_fwd = [(0.0, start_state)]
        pq_bwd = [(0.0, end_state)]
        settled_fwd = set()
        settled_bwd = set()
        settled_fwd_by_node = defaultdict(list)
        settled_bwd_by_node = defaultdict(list)

        best_total = float("inf")
        best_balance = float("inf")
        meeting_state_fwd = None
        meeting_state_bwd = None
        nodes_expanded = 0

        def _consider_meeting(fwd_state, bwd_state, total):
            nonlocal best_total, best_balance, meeting_state_fwd, meeting_state_bwd
            balance = abs(dist_fwd[fwd_state] - dist_bwd[bwd_state])
            if total < best_total or (total == best_total and balance < best_balance):
                best_total = total
                best_balance = balance
                meeting_state_fwd = fwd_state
                meeting_state_bwd = bwd_state

        while pq_fwd and pq_bwd:
            if pq_fwd[0][0] + pq_bwd[0][0] > best_total:
                break

            expand_forward = pq_fwd[0][0] <= pq_bwd[0][0]

            if expand_forward:
                current_dist, current_state = heapq.heappop(pq_fwd)
                current, walked_fwd = current_state
                if current_dist > dist_fwd[current_state] or current_state in settled_fwd:
                    continue
                settled_fwd.add(current_state)
                settled_fwd_by_node[current].append(current_state)
                nodes_expanded += 1

                for bwd_state in settled_bwd_by_node.get(current, []):
                    if self.walk_cap_enabled and walked_fwd + bwd_state[1] > self.max_total_walk_m:
                        continue
                    total = current_dist + dist_bwd[bwd_state]
                    _consider_meeting(current_state, bwd_state, total)

                for _, neighbor, _key, data in self.graph.out_edges(current, keys=True, data=True):
                    walk_step = _walk_m(data)
                    next_walk_fwd = walked_fwd + walk_step
                    if self.walk_cap_enabled and next_walk_fwd > self.max_total_walk_m:
                        continue

                    neighbor_state = (neighbor, next_walk_fwd)
                    step = _edge_cost(data, w_time, w_price, w_co2, scales=self.cost_scales)
                    tentative = current_dist + step
                    if tentative < dist_fwd[neighbor_state]:
                        dist_fwd[neighbor_state] = tentative
                        prev_fwd[neighbor_state] = current_state
                        edge_fwd[neighbor_state] = dict(data)
                        heapq.heappush(pq_fwd, (tentative, neighbor_state))
                        for bwd_state in settled_bwd_by_node.get(neighbor, []):
                            if self.walk_cap_enabled and next_walk_fwd + bwd_state[1] > self.max_total_walk_m:
                                continue
                            total = tentative + dist_bwd[bwd_state]
                            _consider_meeting(neighbor_state, bwd_state, total)
            else:
                current_dist, current_state = heapq.heappop(pq_bwd)
                current, walked_bwd = current_state
                if current_dist > dist_bwd[current_state] or current_state in settled_bwd:
                    continue
                settled_bwd.add(current_state)
                settled_bwd_by_node[current].append(current_state)
                nodes_expanded += 1

                for fwd_state in settled_fwd_by_node.get(current, []):
                    if self.walk_cap_enabled and walked_bwd + fwd_state[1] > self.max_total_walk_m:
                        continue
                    total = current_dist + dist_fwd[fwd_state]
                    _consider_meeting(fwd_state, current_state, total)

                for predecessor, _, _key, data in self.graph.in_edges(current, keys=True, data=True):
                    walk_step = _walk_m(data)
                    next_walk_bwd = walked_bwd + walk_step
                    if self.walk_cap_enabled and next_walk_bwd > self.max_total_walk_m:
                        continue

                    predecessor_state = (predecessor, next_walk_bwd)
                    step = _edge_cost(data, w_time, w_price, w_co2, scales=self.cost_scales)
                    tentative = current_dist + step
                    if tentative < dist_bwd[predecessor_state]:
                        dist_bwd[predecessor_state] = tentative
                        next_bwd[predecessor_state] = current_state
                        edge_bwd[predecessor_state] = dict(data)
                        heapq.heappush(pq_bwd, (tentative, predecessor_state))
                        for fwd_state in settled_fwd_by_node.get(predecessor, []):
                            if self.walk_cap_enabled and next_walk_bwd + fwd_state[1] > self.max_total_walk_m:
                                continue
                            total = tentative + dist_fwd[fwd_state]
                            _consider_meeting(fwd_state, predecessor_state, total)

        if meeting_state_fwd is None or meeting_state_bwd is None:
            return None

        fwd_states = []
        curr = meeting_state_fwd
        while curr is not None:
            fwd_states.append(curr)
            curr = prev_fwd.get(curr)
        fwd_states.reverse()

        bwd_states = []
        curr = next_bwd.get(meeting_state_bwd)
        while curr is not None:
            bwd_states.append(curr)
            curr = next_bwd.get(curr)

        fwd_nodes = [state[0] for state in fwd_states]
        bwd_nodes = [state[0] for state in bwd_states]
        full_nodes = fwd_nodes + bwd_nodes
        if not full_nodes or full_nodes[0] != start or full_nodes[-1] != end:
            return None
        reported_meeting_node = meeting_state_fwd[0]

        full_edges = []
        for prev_state, next_state in zip(fwd_states, fwd_states[1:]):
            full_edges.append((prev_state[0], next_state[0], edge_fwd[next_state]))
        curr = meeting_state_bwd
        while curr in next_bwd and next_bwd[curr] is not None:
            nxt = next_bwd[curr]
            full_edges.append((curr[0], nxt[0], edge_bwd[curr]))
            curr = nxt

        return {
            "nodes": full_nodes,
            "edges": full_edges,
            "nodes_expanded": nodes_expanded,
            "meeting_node": reported_meeting_node,
            "algorithm": "Bidirectional Dijkstra",
        }


# Backward-compatible class name used by API imports.
BidirectionalBFSRouter = BidirectionalDijkstraRouter


__all__ = ["BidirectionalDijkstraRouter", "BidirectionalBFSRouter"]