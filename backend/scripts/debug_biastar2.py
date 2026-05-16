import os, sys
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from collections import defaultdict
from app.core.graph_loader import load_graph
from app.algorithms.bidirectional import BidirectionalAStarRouter
from app.algorithms.landmarks import precompute_landmark_distances
from app.algorithms.routers import _normalize_weights, _heuristic_cost

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))
landmark_dists = precompute_landmark_distances(G, node_database, k=12)

# Pick the first failing sample: 1298 -> 30
start, end = 1298, 30
weights = {"time": 0.33, "price": 0.33, "co2": 0.34}
w_time, w_price, w_co2 = _normalize_weights(weights)

# Simulate the loop manually to see what happens at the stopping condition
import heapq, itertools
from app.algorithms.routers import _edge_cost
from app.core.config import MODE_FREQUENCIES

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

open_fwd = []
open_bwd = []
tie = itertools.count()
heapq.heappush(open_fwd, (0.0 + _h_fwd(start), next(tie), start_state))
heapq.heappush(open_bwd, (0.0 + _h_bwd(end), next(tie), end_state))

print(f"Initial f_fwd = {open_fwd[0][0]:.4f}")
print(f"Initial f_bwd = {open_bwd[0][0]:.4f}")
print(f"Initial f_fwd + f_bwd = {open_fwd[0][0] + open_bwd[0][0]:.4f}")
print(f"best_total starts at inf")
print()

# The problem: on the very first iteration, if f_fwd + f_bwd >= inf is False (it is, inf is larger),
# so they proceed. But the heuristics can be large, so after just a few expansions
# min_f_fwd + min_f_bwd can exceed any meeting found so far.

# Let's check: what is h_fwd(start) and h_bwd(end)?
print(f"h_fwd(start={start}) = {_h_fwd(start):.4f}")
print(f"h_bwd(end={end}) = {_h_bwd(end):.4f}")
print(f"Sum of heuristics = {_h_fwd(start) + _h_bwd(end):.4f}")
print()

# The correct stopping condition should be:
# min_g_fwd + min_g_bwd >= best_total
# where min_g_fwd = min(g_fwd[s] for s in open_fwd)
# NOT min_f_fwd + min_f_bwd

# Even better: the standard Bi-A* stopping condition is:
# min(f_fwd, f_bwd) >= best_total
# i.e., the minimum f-value in EITHER queue (not their sum) exceeds the best found path.
print("The bug: f_fwd + f_bwd double-counts the heuristic distance.")
print("For any meeting node m on the optimal path:")
print("  actual_cost = g_fwd(m) + g_bwd(m)")
print("  but f_fwd + f_bwd = g_fwd + h(fwd_node, end) + g_bwd + h(bwd_node, start)")
print("  This sum is MUCH larger than the actual path cost.")
