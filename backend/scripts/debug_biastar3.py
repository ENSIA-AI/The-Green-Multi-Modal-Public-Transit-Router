import os, sys
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from collections import defaultdict
import heapq, itertools
from app.core.graph_loader import load_graph
from app.algorithms.landmarks import precompute_landmark_distances
from app.algorithms.routers import _normalize_weights, _heuristic_cost, _edge_cost
from app.core.config import MODE_FREQUENCIES

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))
landmark_dists = precompute_landmark_distances(G, node_database, k=12)

start, end = 1298, 30
weights = {"time": 0.33, "price": 0.33, "co2": 0.34}
w_time, w_price, w_co2 = _normalize_weights(weights)

def _walk_m(edge_data):
    mode = str(edge_data.get("mode", "Walk")).strip().lower()
    if mode != "walk":
        return 0
    dist_km = float(edge_data.get("distance_km", 0.0))
    if dist_km <= 0:
        return 0
    return int(round(dist_km * 1000.0))

def _h_fwd(node_id):
    return _heuristic_cost(node_id=node_id, goal_id=end, node_database=node_database, w_time=w_time, landmark_dists=landmark_dists)

def _h_bwd(node_id):
    return _heuristic_cost(node_id=node_id, goal_id=start, node_database=node_database, w_time=w_time, landmark_dists=landmark_dists)

max_total_walk_m = -1  # Relaxed
walk_cap_enabled = max_total_walk_m >= 0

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
meeting_state_fwd = None
meeting_state_bwd = None

iteration = 0
fwd_settled_nodes = set()
bwd_settled_nodes = set()

while open_fwd and open_bwd:
    min_g_fwd = g_fwd[open_fwd[0][2]]
    min_g_bwd = g_bwd[open_bwd[0][2]]
    if min_g_fwd + min_g_bwd >= best_total:
        print(f"STOPPING: min_g_fwd={min_g_fwd:.2f} + min_g_bwd={min_g_bwd:.2f} = {min_g_fwd+min_g_bwd:.2f} >= best_total={best_total:.2f}")
        break

    expand_forward = open_fwd[0][0] <= open_bwd[0][0]
    iteration += 1
    
    if expand_forward:
        _f, _t, current_state = heapq.heappop(open_fwd)
        current, walked_fwd, current_mode_fwd = current_state
        if current_state in settled_fwd:
            continue
        settled_fwd.add(current_state)
        settled_fwd_by_node[current].append(current_state)
        fwd_settled_nodes.add(current)

        # Meeting check
        for bwd_state in settled_bwd_by_node.get(current, []):
            if walk_cap_enabled and walked_fwd + bwd_state[1] > max_total_walk_m:
                continue
            total = g_fwd[current_state] + g_bwd[bwd_state]
            if total < best_total:
                best_total = total
                meeting_state_fwd = current_state
                meeting_state_bwd = bwd_state
                print(f"  MEETING at node {current} (iter {iteration}): g_fwd={g_fwd[current_state]:.2f} + g_bwd={g_bwd[bwd_state]:.2f} = {total:.2f}")

        for _, neighbor, _key, data in G.out_edges(current, keys=True, data=True):
            edge_mode = str(data.get("mode", "Walk")).strip().capitalize()
            if edge_mode.lower() == "walk":
                edge_mode = "Walk"
            walk_step = _walk_m(data)
            next_walk = walked_fwd + walk_step
            if walk_cap_enabled and next_walk > max_total_walk_m:
                continue
            neighbor_state = (neighbor, next_walk, edge_mode)
            is_transfer = (current_mode_fwd != edge_mode) or edge_mode == "Bus"
            is_boarding = (current_mode_fwd != edge_mode) and edge_mode != "Walk"
            wait_time = (MODE_FREQUENCIES.get(edge_mode.lower(), 0.0) / 2.0) if is_boarding else 0.0
            tentative = g_fwd[current_state] + _edge_cost(data, w_time, w_price, w_co2, is_transfer=is_transfer, wait_time=wait_time)
            if tentative < g_fwd[neighbor_state]:
                g_fwd[neighbor_state] = tentative
                prev_fwd[neighbor_state] = current_state
                edge_fwd[neighbor_state] = dict(data)
                heapq.heappush(open_fwd, (tentative + _h_fwd(neighbor), next(tie), neighbor_state))
                for bwd_state in settled_bwd_by_node.get(neighbor, []):
                    if walk_cap_enabled and next_walk + bwd_state[1] > max_total_walk_m:
                        continue
                    total = tentative + g_bwd[bwd_state]
                    if total < best_total:
                        best_total = total
                        meeting_state_fwd = neighbor_state
                        meeting_state_bwd = bwd_state
                        print(f"  MEETING at node {neighbor} (iter {iteration}): g_fwd={tentative:.2f} + g_bwd={g_bwd[bwd_state]:.2f} = {total:.2f}")
    else:
        _f, _t, current_state = heapq.heappop(open_bwd)
        current, walked_bwd, current_mode_bwd = current_state
        if current_state in settled_bwd:
            continue
        settled_bwd.add(current_state)
        settled_bwd_by_node[current].append(current_state)
        bwd_settled_nodes.add(current)

        for fwd_state in settled_fwd_by_node.get(current, []):
            if walk_cap_enabled and walked_bwd + fwd_state[1] > max_total_walk_m:
                continue
            total = g_bwd[current_state] + g_fwd[fwd_state]
            if total < best_total:
                best_total = total
                meeting_state_fwd = fwd_state
                meeting_state_bwd = current_state
                print(f"  MEETING at node {current} (iter {iteration}): g_fwd={g_fwd[fwd_state]:.2f} + g_bwd={g_bwd[current_state]:.2f} = {total:.2f}")

        for predecessor, _, _key, data in G.in_edges(current, keys=True, data=True):
            edge_mode = str(data.get("mode", "Walk")).strip().capitalize()
            if edge_mode.lower() == "walk":
                edge_mode = "Walk"
            walk_step = _walk_m(data)
            next_walk = walked_bwd + walk_step
            if walk_cap_enabled and next_walk > max_total_walk_m:
                continue
            pred_state = (predecessor, next_walk, edge_mode)
            is_transfer = (current_mode_bwd != edge_mode) or edge_mode == "Bus"
            is_boarding = (current_mode_bwd != edge_mode) and edge_mode != "Walk"
            wait_time = (MODE_FREQUENCIES.get(edge_mode.lower(), 0.0) / 2.0) if is_boarding else 0.0
            tentative = g_bwd[current_state] + _edge_cost(data, w_time, w_price, w_co2, is_transfer=is_transfer, wait_time=wait_time)
            if tentative < g_bwd[pred_state]:
                g_bwd[pred_state] = tentative
                next_bwd[pred_state] = current_state
                edge_bwd[pred_state] = dict(data)
                heapq.heappush(open_bwd, (tentative + _h_bwd(predecessor), next(tie), pred_state))
                for fwd_state in settled_fwd_by_node.get(predecessor, []):
                    if walk_cap_enabled and next_walk + fwd_state[1] > max_total_walk_m:
                        continue
                    total = tentative + g_fwd[fwd_state]
                    if total < best_total:
                        best_total = total
                        meeting_state_fwd = fwd_state
                        meeting_state_bwd = pred_state
                        print(f"  MEETING at node {predecessor} (iter {iteration}): g_fwd={g_fwd[fwd_state]:.2f} + g_bwd={tentative:.2f} = {total:.2f}")

    if iteration > 50000:
        print(f"TIMEOUT after {iteration} iterations")
        break

print(f"\nTotal iterations: {iteration}")
print(f"Forward settled: {len(fwd_settled_nodes)} unique nodes, {len(settled_fwd)} states")
print(f"Backward settled: {len(bwd_settled_nodes)} unique nodes, {len(settled_bwd)} states")
print(f"Overlap: {fwd_settled_nodes & bwd_settled_nodes}")
print(f"best_total: {best_total}")
print(f"meeting_state_fwd: {meeting_state_fwd}")
print(f"meeting_state_bwd: {meeting_state_bwd}")

if meeting_state_fwd is not None:
    # Try reconstruction
    fwd_states = []
    cur = meeting_state_fwd
    while cur is not None:
        fwd_states.append(cur)
        cur = prev_fwd.get(cur)
    fwd_states.reverse()
    
    bwd_states = []
    cur = meeting_state_bwd
    while cur is not None:
        bwd_states.append(cur)
        cur = next_bwd.get(cur)
    bwd_states = bwd_states[1:]  # skip meeting node (already in fwd)
    
    full_states = fwd_states + bwd_states
    full_nodes = [s[0] for s in full_states]
    print(f"\nReconstructed path: {full_nodes}")
    print(f"  starts at {full_nodes[0]} (expected {start})")
    print(f"  ends at {full_nodes[-1]} (expected {end})")
    
    if full_nodes[0] != start or full_nodes[-1] != end:
        print("  PATH RECONSTRUCTION FAILED!")
        
        # Debug: check edge reconstruction
        print(f"\n  Forward states: {fwd_states}")
        print(f"  Backward states (after meeting): {bwd_states}")
        
        # Check if edge_fwd has all required edges
        for i, (ps, ns) in enumerate(zip(full_states, full_states[1:])):
            has_fwd = ns in edge_fwd
            has_bwd = ps in edge_bwd
            print(f"  Edge {i}: {ps[0]}->{ns[0]}  edge_fwd={has_fwd}  edge_bwd={has_bwd}")
else:
    print("\nNO MEETING FOUND!")
    print(f"Open fwd remaining: {len(open_fwd)}")
    print(f"Open bwd remaining: {len(open_bwd)}")
    
    if not open_fwd:
        print("Forward queue exhausted!")
    if not open_bwd:
        print("Backward queue exhausted!")
