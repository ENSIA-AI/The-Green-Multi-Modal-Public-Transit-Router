import os, sys, random
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)
from app.core.graph_loader import load_graph
from scripts.test_new_bi_astar import NewBidirectionalAStarRouter
from app.algorithms.landmarks import precompute_landmark_distances

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))
landmark_dists = precompute_landmark_distances(G, node_database, k=12)

router_strict = NewBidirectionalAStarRouter(G, node_database, max_total_walk_km=1.0, landmark_dists=landmark_dists)
router_relaxed = NewBidirectionalAStarRouter(G, node_database, max_total_walk_km=-1.0, landmark_dists=landmark_dists)

weights = {"time": 0.33, "price": 0.33, "co2": 0.34}

nodes = list(G.nodes())
random.seed(42)
samples = []
while len(samples) < 150:
    start = random.choice(nodes)
    end = random.choice(nodes)
    if start != end: samples.append((start, end))

found = 0
for i, (s, e) in enumerate(samples):
    res = router_strict.find_path(s, e, weights)
    if not res:
        res = router_relaxed.find_path(s, e, weights)
    if res:
        found += 1

print(f"Success rate with fallback: {found}/150")
