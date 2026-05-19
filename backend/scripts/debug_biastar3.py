import os, sys
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)
from app.core.graph_loader import load_graph
from scripts.test_new_bi_astar import NewBidirectionalAStarRouter

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))

start, end = 1317, 1350
weights = {"time": 0.33, "price": 0.33, "co2": 0.34}

router_relaxed = NewBidirectionalAStarRouter(G, node_database, max_total_walk_km=-1.0)
res = router_relaxed.find_path(start, end, weights)
print("Bi-A* Relaxed found:", res is not None)
