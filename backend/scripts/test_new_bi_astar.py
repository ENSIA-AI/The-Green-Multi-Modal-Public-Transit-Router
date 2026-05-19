import os
import sys
import time
import heapq
import itertools
from collections import defaultdict

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from app.core.graph_loader import load_graph
from app.algorithms.routers import BaseRouter, _normalize_weights, _edge_cost, MODE_FREQUENCIES
from app.algorithms.astar import _heuristic_cost

class NewBidirectionalAStarRouter(BaseRouter):
    def __init__(self, graph, node_database=None, max_speed_kmh=40.0, max_total_walk_km=1.0, landmark_dists=None):
        super().__init__(graph, node_database=node_database)
        self.max_speed_kmh = float(max_speed_kmh)
        self.max_total_walk_m = int(round(float(max_total_walk_km) * 1000.0))
        self.walk_cap_enabled = self.max_total_walk_m >= 0
        self.landmark_dists = landmark_dists

    def find_path(self, start: int, end: int, weights: dict) -> dict | None:
        if start not in self.graph or end not in self.graph:
            return None
        if start == end:
            return {"nodes": [start], "edges": [], "nodes_expanded": 0, "meeting_node": start, "algorithm": "Bi-A*"}

        w_time, w_price, w_co2 = _normalize_weights(weights)

        def _walk_m(edge_data):
            mode = str(edge_data.get("mode", "Walk")).strip().lower()
            if mode != "walk": return 0
            dist_km = float(edge_data.get("distance_km", 0.0))
            if dist_km <= 0: return 0
            return int(round(dist_km * 1000.0))

        def _h_fwd(node_id: int) -> float:
            return _heuristic_cost(node_id=node_id, goal_id=end, node_database=self.node_database, w_time=w_time, landmark_dists=self.landmark_dists)

        def _h_bwd(node_id: int) -> float:
            return _heuristic_cost(node_id=node_id, goal_id=start, node_database=self.node_database, w_time=w_time, landmark_dists=self.landmark_dists)

        # EXACT WALKING DISTANCE (No more buckets)
        start_state = (start, 0, "Walk")
        end_state = (end, 0, "Walk")

        g_fwd = defaultdict(lambda: float("inf"))
        g_bwd = defaultdict(lambda: float("inf"))
        g_fwd[start_state] = 0.0
        g_bwd[end_state] = 0.0

        prev_fwd = {start_state: None}
        next_bwd = {end_state: None}
        edge_fwd = {}
        edge_bwd = {}

        open_fwd = []
        open_bwd = []
        tie = itertools.count()
        heapq.heappush(open_fwd, (0.0 + _h_fwd(start), next(tie), start_state))
        heapq.heappush(open_bwd, (0.0 + _h_bwd(end), next(tie), end_state))

        settled_fwd = set()
        settled_bwd = set()
        settled_fwd_by_node = defaultdict(list)
        settled_bwd_by_node = defaultdict(list)

        best_total = float("inf")
        best_balance = float("inf")
        meeting_state_fwd = None
        meeting_state_bwd = None

        expanded_nodes = set()
        state_expansions = 0

        # PARETO DOMINANCE PRUNING MAPS
        dom_fwd = defaultdict(list)
        dom_bwd = defaultdict(list)

        def _is_dominated(node, mode, d, w, dom_map):
            for d_old, w_old in dom_map[(node, mode)]:
                if d_old <= d + 1e-7 and w_old <= w:
                    return True
            return False

        def _add_to_dom(node, mode, d, w, dom_map):
            new_list = [(d, w)]
            for d_old, w_old in dom_map[(node, mode)]:
                if not (d <= d_old + 1e-7 and w <= w_old):
                    new_list.append((d_old, w_old))
            dom_map[(node, mode)] = new_list

        def _consider_meeting(fwd_state, bwd_state, total):
            nonlocal best_total, best_balance, meeting_state_fwd, meeting_state_bwd
            balance = abs(g_fwd[fwd_state] - g_bwd[bwd_state])
            if total < best_total or (total == best_total and balance < best_balance):
                best_total = total
                best_balance = balance
                meeting_state_fwd = fwd_state
                meeting_state_bwd = bwd_state

        while open_fwd and open_bwd:
            # STOPPING CONDITION
            min_g_fwd = g_fwd[open_fwd[0][2]]
            min_g_bwd = g_bwd[open_bwd[0][2]]
            if min_g_fwd + min_g_bwd >= best_total:
                break

            expand_forward = open_fwd[0][0] <= open_bwd[0][0]

            if expand_forward:
                _f, _t, current_state = heapq.heappop(open_fwd)
                current, walked_fwd, current_mode_fwd = current_state
                current_g = g_fwd[current_state]

                if current_state in settled_fwd or _is_dominated(current, current_mode_fwd, current_g, walked_fwd, dom_fwd):
                    continue

                settled_fwd.add(current_state)
                _add_to_dom(current, current_mode_fwd, current_g, walked_fwd, dom_fwd)
                settled_fwd_by_node[current].append(current_state)
                state_expansions += 1
                expanded_nodes.add(current)

                for bwd_state in settled_bwd_by_node.get(current, []):
                    if self.walk_cap_enabled and walked_fwd + bwd_state[1] > self.max_total_walk_m:
                        continue
                    total = current_g + g_bwd[bwd_state]
                    _consider_meeting(current_state, bwd_state, total)

                for _, neighbor, _key, data in self.graph.out_edges(current, keys=True, data=True):
                    edge_mode = str(data.get("mode", "Walk")).strip().capitalize()
                    if edge_mode.lower() == "walk": edge_mode = "Walk"
                    
                    next_walk = walked_fwd + _walk_m(data)
                    if self.walk_cap_enabled and next_walk > self.max_total_walk_m:
                        continue

                    neighbor_state = (neighbor, next_walk, edge_mode)
                    is_transfer = (current_mode_fwd != edge_mode) or edge_mode == "Bus"
                    is_boarding = (current_mode_fwd != edge_mode) and edge_mode != "Walk"
                    wait_time = (MODE_FREQUENCIES.get(edge_mode.lower(), 0.0) / 2.0) if is_boarding else 0.0

                    tentative = current_g + _edge_cost(data, w_time, w_price, w_co2, is_transfer=is_transfer, wait_time=wait_time)
                    
                    if tentative < g_fwd[neighbor_state]:
                        g_fwd[neighbor_state] = tentative
                        prev_fwd[neighbor_state] = current_state
                        edge_fwd[neighbor_state] = dict(data)
                        fscore = tentative + _h_fwd(neighbor)
                        heapq.heappush(open_fwd, (fscore, next(tie), neighbor_state))

                        for bwd_state in settled_bwd_by_node.get(neighbor, []):
                            if self.walk_cap_enabled and next_walk + bwd_state[1] > self.max_total_walk_m:
                                continue
                            total = tentative + g_bwd[bwd_state]
                            _consider_meeting(neighbor_state, bwd_state, total)
            else:
                _f, _t, current_state = heapq.heappop(open_bwd)
                current, walked_bwd, current_mode_bwd = current_state
                current_g = g_bwd[current_state]

                if current_state in settled_bwd or _is_dominated(current, current_mode_bwd, current_g, walked_bwd, dom_bwd):
                    continue

                settled_bwd.add(current_state)
                _add_to_dom(current, current_mode_bwd, current_g, walked_bwd, dom_bwd)
                settled_bwd_by_node[current].append(current_state)
                state_expansions += 1
                expanded_nodes.add(current)

                for fwd_state in settled_fwd_by_node.get(current, []):
                    if self.walk_cap_enabled and walked_bwd + fwd_state[1] > self.max_total_walk_m:
                        continue
                    total = current_g + g_fwd[fwd_state]
                    _consider_meeting(fwd_state, current_state, total)

                for predecessor, _, _key, data in self.graph.in_edges(current, keys=True, data=True):
                    edge_mode = str(data.get("mode", "Walk")).strip().capitalize()
                    if edge_mode.lower() == "walk": edge_mode = "Walk"
                    
                    next_walk = walked_bwd + _walk_m(data)
                    if self.walk_cap_enabled and next_walk > self.max_total_walk_m:
                        continue

                    pred_state = (predecessor, next_walk, edge_mode)
                    is_transfer = (current_mode_bwd != edge_mode) or edge_mode == "Bus"
                    is_boarding = (current_mode_bwd != edge_mode) and edge_mode != "Walk"
                    wait_time = (MODE_FREQUENCIES.get(edge_mode.lower(), 0.0) / 2.0) if is_boarding else 0.0

                    tentative = current_g + _edge_cost(data, w_time, w_price, w_co2, is_transfer=is_transfer, wait_time=wait_time)
                    
                    if tentative < g_bwd[pred_state]:
                        g_bwd[pred_state] = tentative
                        next_bwd[pred_state] = current_state
                        edge_bwd[pred_state] = dict(data)
                        fscore = tentative + _h_bwd(predecessor)
                        heapq.heappush(open_bwd, (fscore, next(tie), pred_state))

                        for fwd_state in settled_fwd_by_node.get(predecessor, []):
                            if self.walk_cap_enabled and next_walk + fwd_state[1] > self.max_total_walk_m:
                                continue
                            total = tentative + g_fwd[fwd_state]
                            _consider_meeting(fwd_state, pred_state, total)

        if meeting_state_fwd is None or meeting_state_bwd is None:
            return None

        # Reconstruct forward
        fwd_states = []
        cur = meeting_state_fwd
        while cur is not None:
            fwd_states.append(cur)
            cur = prev_fwd.get(cur)
        fwd_states.reverse()

        # Reconstruct backward
        bwd_chain = []
        cur = meeting_state_bwd
        while cur is not None:
            bwd_chain.append(cur)
            cur = next_bwd.get(cur)

        fwd_nodes = [s[0] for s in fwd_states]
        bwd_nodes = [s[0] for s in bwd_chain]
        full_nodes = fwd_nodes + bwd_nodes[1:]
        
        if not full_nodes or full_nodes[0] != start or full_nodes[-1] != end:
            return None

        full_edges = []
        for prev_s, next_s in zip(fwd_states, fwd_states[1:]):
            full_edges.append((prev_s[0], next_s[0], edge_fwd[next_s]))
        for prev_s, next_s in zip(bwd_chain, bwd_chain[1:]):
            full_edges.append((prev_s[0], next_s[0], edge_bwd[prev_s]))

        return {
            "nodes": full_nodes,
            "edges": full_edges,
            "nodes_expanded": len(expanded_nodes),
            "state_expansions": state_expansions,
            "meeting_node": meeting_state_fwd[0],
            "algorithm": "Bidirectional A*",
        }

if __name__ == "__main__":
    DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
    G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))
    from app.algorithms.landmarks import precompute_landmark_distances
    landmark_dists = precompute_landmark_distances(G, node_database, k=12)
    router = NewBidirectionalAStarRouter(G, node_database, max_total_walk_km=1.0, landmark_dists=landmark_dists)
    
    start, end = 1298, 30
    weights = {"time": 0.33, "price": 0.33, "co2": 0.34}
    res = router.find_path(start, end, weights)
    print("Test 1:", "FOUND" if res else "FAILED")
    if res:
        print("Nodes expanded:", res['nodes_expanded'])
