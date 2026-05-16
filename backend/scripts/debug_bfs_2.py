import os, sys
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from app.core.graph_loader import load_graph
from app.algorithms.bidirectional import BidirectionalBFSRouter

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))

start, end = 1298, 30
weights = {"time": 0.33, "price": 0.33, "co2": 0.34}

router = BidirectionalBFSRouter(G, node_database, max_total_walk_km=1.0)
res = router.find_path(start, end, weights)
print("Expanded:", router.nodes_expanded if hasattr(router, 'nodes_expanded') else 'N/A')
print("Result for 1298 -> 30:", res)

# Let's run a modified version with prints
from collections import deque, defaultdict
def find_path_bfs_debug(self, start: int, end: int):
    def _walk_m(edge_data):
        mode = str(edge_data.get("mode", "Walk")).strip().lower()
        if mode != "walk": return 0
        dist_km = float(edge_data.get("distance_km", 0.0))
        if dist_km <= 0: return 0
        return int(round(dist_km * 1000.0))

    start_state = (start, 0)
    end_state = (end, 0)

    q_fwd = deque([start_state])
    q_bwd = deque([end_state])

    prev_fwd = {start_state: None}
    next_bwd = {end_state: None}
    edge_fwd = {}
    edge_bwd = {}

    visited_fwd_by_node = defaultdict(list)
    visited_bwd_by_node = defaultdict(list)
    visited_fwd_by_node[start].append(start_state)
    visited_bwd_by_node[end].append(end_state)

    expanded_nodes = set()
    state_expansions = 0

    meeting_state_fwd = None
    meeting_state_bwd = None

    def _cap_ok(fwd_walk, bwd_walk):
        return (not self.walk_cap_enabled) or (fwd_walk + bwd_walk <= self.max_total_walk_m)

    iter_count = 0
    while q_fwd and q_bwd and meeting_state_fwd is None:
        expand_forward = len(q_fwd) <= len(q_bwd)
        iter_count += 1
        
        if expand_forward:
            current_state = q_fwd.popleft()
            current, walked_fwd = current_state
            state_expansions += 1
            expanded_nodes.add(current)
            
            for bwd_state in visited_bwd_by_node.get(current, []):
                if _cap_ok(walked_fwd, bwd_state[1]):
                    meeting_state_fwd = current_state
                    meeting_state_bwd = bwd_state
                    break
            if meeting_state_fwd is not None: break

            for _, neighbor, _key, data in self.graph.out_edges(current, keys=True, data=True):
                next_walk = walked_fwd + _walk_m(data)
                if self.walk_cap_enabled and next_walk > self.max_total_walk_m:
                    continue
                ns = (neighbor, next_walk)
                if ns in prev_fwd: continue
                prev_fwd[ns] = current_state
                edge_fwd[ns] = dict(data)
                visited_fwd_by_node[neighbor].append(ns)
                q_fwd.append(ns)
        else:
            current_state = q_bwd.popleft()
            current, walked_bwd = current_state
            state_expansions += 1
            expanded_nodes.add(current)
            
            for fwd_state in visited_fwd_by_node.get(current, []):
                if _cap_ok(fwd_state[1], walked_bwd):
                    meeting_state_fwd = fwd_state
                    meeting_state_bwd = current_state
                    break
            if meeting_state_fwd is not None: break

            for predecessor, _, _key, data in self.graph.in_edges(current, keys=True, data=True):
                next_walk = walked_bwd + _walk_m(data)
                if self.walk_cap_enabled and next_walk > self.max_total_walk_m:
                    continue
                ps = (predecessor, next_walk)
                if ps in next_bwd: continue
                next_bwd[ps] = current_state
                edge_bwd[ps] = dict(data)
                visited_bwd_by_node[predecessor].append(ps)
                q_bwd.append(ps)
                
        if iter_count > 10000:
            print("timeout")
            break

    print(f"Iterations: {iter_count}, Queue FWD: {len(q_fwd)}, Queue BWD: {len(q_bwd)}")
    print(f"Meeting FWD: {meeting_state_fwd}, BWD: {meeting_state_bwd}")
    if meeting_state_fwd and meeting_state_bwd:
        # Reconstruct backward side (meeting -> end) using next_bwd starting at meeting_state_bwd
        bwd_states = []
        cur = meeting_state_bwd
        while cur is not None:
            bwd_states.append(cur)
            cur = next_bwd.get(cur)
        # BUG HERE: next_bwd.get(cur) is None at some point but bwd_states includes everything
        # Also reconstruction doesn't match Bi-A* fix
        
find_path_bfs_debug(router, start, end)

    print("fwd_states", fwd_states)
    print("bwd_states", bwd_states)
    
find_path_bfs_debug(router, start, end)
