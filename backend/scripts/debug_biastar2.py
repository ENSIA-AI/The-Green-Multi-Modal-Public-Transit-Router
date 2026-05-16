import os, sys
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)
from app.core.graph_loader import load_graph
from scripts.test_new_bi_astar import NewBidirectionalAStarRouter
from app.algorithms.astar import AStarRouter
from app.algorithms.landmarks import precompute_landmark_distances

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))
landmark_dists = precompute_landmark_distances(G, node_database, k=12)

start, end = 1317, 1350
weights = {"time": 0.33, "price": 0.33, "co2": 0.34}

# Find exact optimal path with single A*
astar = AStarRouter(G, node_database, max_total_walk_km=1.0, landmark_dists=landmark_dists)
res_astar = astar.find_path(start, end, weights)
print("A* found:", res_astar is not None)
if res_astar:
    print("A* cost:", res_astar.get('total_cost', 'unknown'))
    print("A* path:", res_astar['nodes'])

print("\n--- Running Bi-A* ---")
router = NewBidirectionalAStarRouter(G, node_database, max_total_walk_km=1.0, landmark_dists=landmark_dists)
res = router.find_path(start, end, weights)
print("Bi-A* found:", res is not None)

