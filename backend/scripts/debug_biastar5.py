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

# Monkey-patch find_path to add debug prints before returning None
from app.algorithms.bidirectional import BidirectionalAStarRouter

original_find_path = BidirectionalAStarRouter.find_path

def debug_find_path(self, start, end, weights):
    result = original_find_path(self, start, end, weights)
    return result

# Instead, let's just trace the reconstruction by calling directly
start, end = 1298, 30
weights = {"time": 0.33, "price": 0.33, "co2": 0.34}

biastar = BidirectionalAStarRouter(G, node_database, max_total_walk_km=-1.0, landmark_dists=landmark_dists)

# Patch the find_path to add print before each return None
import types

w_time, w_price, w_co2 = _normalize_weights(weights)

WALK_BUCKET = 100
def _bucket(walked_m):
    return (walked_m // WALK_BUCKET) * WALK_BUCKET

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

start_state = (start, 0, "Walk")
end_state = (end, 0, "Walk")

g_fwd = defaultdict(lambda: float("inf"))
g_bwd = defaultdict(lambda: float("inf"))
g_fwd[start_state] = 0.0
g_bwd[end_state] = 0.0

actual_walk_fwd = {start_state: 0}
actual_walk_bwd = {end_state: 0}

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
while open_fwd and open_bwd:
    min_g_fwd = g_fwd[open_fwd[0][2]]
    min_g_bwd = g_bwd[open_bwd[0][2]]
    if min_g_fwd + min_g_bwd >= best_total:
        print(f"STOPPING at iter {iteration}: min_g_fwd={min_g_fwd:.2f} + min_g_bwd={min_g_bwd:.2f} >= best_total={best_total:.2f}")
        break
    
    expand_forward = open_fwd[0][0] <= open_bwd[0][0]
    iteration += 1
    
    if expand_forward:
        _f, _t, current_state = heapq.heappop(open_fwd)
        current, walk_bucket_fwd, current_mode_fwd = current_state
        if current_state in settled_fwd:
            continue
        settled_fwd.add(current_state)
        settled_fwd_by_node[current].append(current_state)
        
        real_walk_fwd = actual_walk_fwd.get(current_state, walk_bucket_fwd)
        
        for bwd_state in settled_bwd_by_node.get(current, []):
            total = g_fwd[current_state] + g_bwd[bwd_state]
            if total < best_total:
                best_total = total
                meeting_state_fwd = current_state
                meeting_state_bwd = bwd_state
                print(f"  MEETING at {current} (iter {iteration}): {total:.2f}")
        
        for _, neighbor, _key, data in G.out_edges(current, keys=True, data=True):
            edge_mode = str(data.get("mode", "Walk")).strip().capitalize()
            if edge_mode.lower() == "walk": edge_mode = "Walk"
            walk_step = _walk_m(data)
            next_real_walk = real_walk_fwd + walk_step
            neighbor_state = (neighbor, _bucket(next_real_walk), edge_mode)
            is_transfer = (current_mode_fwd != edge_mode) or edge_mode == "Bus"
            is_boarding = (current_mode_fwd != edge_mode) and edge_mode != "Walk"
            wait_time = (MODE_FREQUENCIES.get(edge_mode.lower(), 0.0) / 2.0) if is_boarding else 0.0
            tentative = g_fwd[current_state] + _edge_cost(data, w_time, w_price, w_co2, is_transfer=is_transfer, wait_time=wait_time)
            if tentative < g_fwd[neighbor_state]:
                g_fwd[neighbor_state] = tentative
                actual_walk_fwd[neighbor_state] = next_real_walk
                prev_fwd[neighbor_state] = current_state
                edge_fwd[neighbor_state] = dict(data)
                heapq.heappush(open_fwd, (tentative + _h_fwd(neighbor), next(tie), neighbor_state))
                for bwd_state in settled_bwd_by_node.get(neighbor, []):
                    total = tentative + g_bwd[bwd_state]
                    if total < best_total:
                        best_total = total
                        meeting_state_fwd = neighbor_state
                        meeting_state_bwd = bwd_state
                        print(f"  MEETING at {neighbor} (iter {iteration}): {total:.2f}")
    else:
        _f, _t, current_state = heapq.heappop(open_bwd)
        current, walk_bucket_bwd, current_mode_bwd = current_state
        if current_state in settled_bwd:
            continue
        settled_bwd.add(current_state)
        settled_bwd_by_node[current].append(current_state)
        
        real_walk_bwd = actual_walk_bwd.get(current_state, walk_bucket_bwd)
        
        for fwd_state in settled_fwd_by_node.get(current, []):
            total = g_bwd[current_state] + g_fwd[fwd_state]
            if total < best_total:
                best_total = total
                meeting_state_fwd = fwd_state
                meeting_state_bwd = current_state
                print(f"  MEETING at {current} (iter {iteration}): {total:.2f}")
        
        for predecessor, _, _key, data in G.in_edges(current, keys=True, data=True):
            edge_mode = str(data.get("mode", "Walk")).strip().capitalize()
            if edge_mode.lower() == "walk": edge_mode = "Walk"
            walk_step = _walk_m(data)
            next_real_walk = real_walk_bwd + walk_step
            pred_state = (predecessor, _bucket(next_real_walk), edge_mode)
            is_transfer = (current_mode_bwd != edge_mode) or edge_mode == "Bus"
            is_boarding = (current_mode_bwd != edge_mode) and edge_mode != "Walk"
            wait_time = (MODE_FREQUENCIES.get(edge_mode.lower(), 0.0) / 2.0) if is_boarding else 0.0
            tentative = g_bwd[current_state] + _edge_cost(data, w_time, w_price, w_co2, is_transfer=is_transfer, wait_time=wait_time)
            if tentative < g_bwd[pred_state]:
                g_bwd[pred_state] = tentative
                actual_walk_bwd[pred_state] = next_real_walk
                next_bwd[pred_state] = current_state
                edge_bwd[pred_state] = dict(data)
                heapq.heappush(open_bwd, (tentative + _h_bwd(predecessor), next(tie), pred_state))
                for fwd_state in settled_fwd_by_node.get(predecessor, []):
                    total = tentative + g_fwd[fwd_state]
                    if total < best_total:
                        best_total = total
                        meeting_state_fwd = fwd_state
                        meeting_state_bwd = pred_state
                        print(f"  MEETING at {predecessor} (iter {iteration}): {total:.2f}")
    
    if iteration > 5000:
        print("TIMEOUT")
        break

print(f"\nIterations: {iteration}")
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
    bwd_states = bwd_states[1:]
    
    full_states = fwd_states + bwd_states
    full_nodes = [s[0] for s in full_states]
    
    print(f"\nFwd states: {fwd_states}")
    print(f"Bwd states: {bwd_states}")
    print(f"Full path: {full_nodes}")
    print(f"Start matches: {full_nodes[0] == start}")
    print(f"End matches: {full_nodes[-1] == end}")
    
    # Check edge reconstruction
    for i, (ps, ns) in enumerate(zip(full_states, full_states[1:])):
        has_fwd = ns in edge_fwd
        has_bwd = ps in edge_bwd
        print(f"  Step {i}: {ps[0]}->{ns[0]}  edge_fwd={has_fwd}  edge_bwd={has_bwd}")
        if not has_fwd and not has_bwd:
            print(f"    *** MISSING EDGE! ***")
