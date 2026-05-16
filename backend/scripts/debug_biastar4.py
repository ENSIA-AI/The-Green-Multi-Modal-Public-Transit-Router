import os, sys
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from app.core.graph_loader import load_graph
from app.algorithms.bidirectional import BidirectionalAStarRouter
from app.algorithms.landmarks import precompute_landmark_distances

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))
landmark_dists = precompute_landmark_distances(G, node_database, k=12)

weights = {"time": 0.33, "price": 0.33, "co2": 0.34}

# Test with the actual router class
biastar = BidirectionalAStarRouter(G, node_database, max_total_walk_km=-1.0, landmark_dists=landmark_dists)
result = biastar.find_path(1298, 30, weights)
print(f"Result: {result}")

if result is None:
    print("FAILED - the actual router class returns None")
    print("This confirms the bug is in the dominance pruning or reconstruction, not the stopping condition")
else:
    print(f"SUCCESS - path: {result['nodes']}")
