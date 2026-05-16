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
print("Result for 1298 -> 30:", res)

# Let's test a few more
for s, e in [(2002, 75), (1250, 58), (1146, 4)]:
    res = router.find_path(s, e, weights)
    print(f"Result for {s} -> {e}:", "FOUND" if res else "NOT FOUND")

