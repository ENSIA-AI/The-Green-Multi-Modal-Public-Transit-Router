import os, sys, random
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from app.core.graph_loader import load_graph
from app.algorithms.astar import AStarRouter
from app.algorithms.dijkstra import DijkstraRouter
from app.algorithms.bidirectional import BidirectionalAStarRouter, BidirectionalDijkstraRouter
from app.algorithms.landmarks import precompute_landmark_distances

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))
landmark_dists = precompute_landmark_distances(G, node_database, k=12)

weights = {"time": 0.33, "price": 0.33, "co2": 0.34}

# Use the same seed as the benchmark
random.seed(42)
nodes = list(G.nodes())
samples = []
while len(samples) < 150:
    s, e = random.choice(nodes), random.choice(nodes)
    if s != e:
        samples.append((s, e))

# Test each pair: compare Dijkstra (always finds) vs Bi-A*
dijkstra = DijkstraRouter(G, node_database, max_total_walk_km=1.0)
dijkstra_relaxed = DijkstraRouter(G, node_database, max_total_walk_km=-1.0)
biastar = BidirectionalAStarRouter(G, node_database, max_total_walk_km=1.0, landmark_dists=landmark_dists)
biastar_relaxed = BidirectionalAStarRouter(G, node_database, max_total_walk_km=-1.0, landmark_dists=landmark_dists)

failures = []
for i, (s, e) in enumerate(samples):
    # Dijkstra (strict then relaxed)
    rd = dijkstra.find_path(s, e, weights)
    if rd is None:
        rd = dijkstra_relaxed.find_path(s, e, weights)
    
    # Bi-A* (strict then relaxed)
    rb = biastar.find_path(s, e, weights)
    if rb is None:
        rb = biastar_relaxed.find_path(s, e, weights)
    
    dijkstra_found = rd is not None
    biastar_found = rb is not None
    
    if dijkstra_found and not biastar_found:
        failures.append((i, s, e))

print(f"Total failures (Dijkstra found, Bi-A* missed): {len(failures)}")
if not failures:
    print("No failures! Bi-A* finds everything Dijkstra does.")
    sys.exit(0)

print(f"\nExamining first 5 failures in detail:")
for idx, (i, s, e) in enumerate(failures[:5]):
    print(f"\n{'='*60}")
    print(f"Failure {idx+1}: sample {i}, {s} -> {e}")
    
    # Re-run Bi-A* with strict only to see what happens
    rb_strict = biastar.find_path(s, e, weights)
    rb_relax = biastar_relaxed.find_path(s, e, weights)
    rd_strict = dijkstra.find_path(s, e, weights)
    rd_relax = dijkstra_relaxed.find_path(s, e, weights)
    
    print(f"  Dijkstra strict: {'FOUND' if rd_strict else 'NONE'}")
    print(f"  Dijkstra relaxed: {'FOUND' if rd_relax else 'NONE'}")
    print(f"  Bi-A* strict:    {'FOUND' if rb_strict else 'NONE'}")
    print(f"  Bi-A* relaxed:   {'FOUND' if rb_relax else 'NONE'}")
    
    if rd_strict:
        print(f"  Dijkstra strict path length: {len(rd_strict['nodes'])} nodes, expanded: {rd_strict['nodes_expanded']}")
    if rd_relax and not rd_strict:
        print(f"  Dijkstra relaxed path length: {len(rd_relax['nodes'])} nodes, expanded: {rd_relax['nodes_expanded']}")
