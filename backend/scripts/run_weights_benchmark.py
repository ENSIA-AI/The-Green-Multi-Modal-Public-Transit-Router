import os, sys, random, time
import pandas as pd

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from app.core.graph_loader import load_graph
from app.algorithms.landmarks import precompute_landmark_distances
from app.algorithms.dijkstra import DijkstraRouter
from app.algorithms.astar import AStarRouter
from app.algorithms.bidirectional import (
    BidirectionalDijkstraRouter,
    BidirectionalAStarRouter,
    BidirectionalBFSRouter,
)

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
print("Loading graph data...")
G, node_database = load_graph(os.path.join(DATA_DIR, "nodes.csv"), os.path.join(DATA_DIR, "edges.csv"))

print("[ALT] Precomputing landmark distances...")
LANDMARK_DISTS = precompute_landmark_distances(G, node_database, k=12)

def create_algorithms(walk_km):
    return {
        "Dijkstra": DijkstraRouter(graph=G, node_database=node_database, max_total_walk_km=walk_km),
        "A*": AStarRouter(graph=G, node_database=node_database, max_total_walk_km=walk_km, landmark_dists=LANDMARK_DISTS),
        "Bi-Dijkstra": BidirectionalDijkstraRouter(graph=G, node_database=node_database, max_total_walk_km=walk_km),
        "Bi-A*": BidirectionalAStarRouter(graph=G, node_database=node_database, max_total_walk_km=walk_km, landmark_dists=LANDMARK_DISTS),
        "Bi-BFS": BidirectionalBFSRouter(graph=G, node_database=node_database, max_total_walk_km=walk_km),
    }

routers_strict = create_algorithms(1.0)
routers_relaxed = create_algorithms(-1.0)

cases = {
    "Case 1 (Time Focus)": {"time": 80, "price": 10, "co2": 10},
    "Case 2 (Price Focus)": {"time": 10, "price": 80, "co2": 10},
    "Case 3 (CO2 Focus)": {"time": 10, "price": 10, "co2": 80},
    "Case 4 (Time=0)": {"time": 0, "price": 50, "co2": 50},
}

num_samples = 1000
nodes = list(G.nodes())
random.seed(42)

samples = []
while len(samples) < num_samples:
    s = random.choice(nodes)
    e = random.choice(nodes)
    if s != e:
        samples.append((s, e))

all_results = []

for case_name, weights in cases.items():
    print(f"\n{'='*50}\nRunning {case_name}: {weights}\n{'='*50}")
    
    # Store aggregated metrics for this case
    metrics = {alg: {"time": [], "nodes": [], "found": 0} for alg in routers_strict.keys()}

    for i, (start, end) in enumerate(samples):
        if (i + 1) % 100 == 0:
            print(f"  {case_name} Sample {i+1}/{num_samples}...")
        
        for alg_name in routers_strict.keys():
            t_start = time.perf_counter()
            res = routers_strict[alg_name].find_path(start, end, weights)
            t_end = time.perf_counter()
            
            if res is None:
                t_start_rel = time.perf_counter()
                res = routers_relaxed[alg_name].find_path(start, end, weights)
                t_end_rel = time.perf_counter()
                exec_time = (t_end - t_start) * 1000.0 + (t_end_rel - t_start_rel) * 1000.0
            else:
                exec_time = (t_end - t_start) * 1000.0

            if res is not None:
                metrics[alg_name]["time"].append(exec_time)
                metrics[alg_name]["nodes"].append(res.get("nodes_expanded", 0))
                metrics[alg_name]["found"] += 1

    print(f"\nRESULTS FOR {case_name}:")
    print(f"{'Algorithm':<15} | {'Avg Time (ms)':<15} | {'Median Time':<15} | {'Avg Nodes':<12} | {'Found':<10}")
    print("-" * 75)
    for alg in metrics:
        times = metrics[alg]["time"]
        nodes_exp = metrics[alg]["nodes"]
        found = metrics[alg]["found"]
        
        if len(times) > 0:
            avg_t = sum(times) / len(times)
            med_t = sorted(times)[len(times)//2]
            avg_n = sum(nodes_exp) / len(nodes_exp)
            print(f"{alg:<15} | {avg_t:<15.2f} | {med_t:<15.2f} | {avg_n:<12.1f} | {found}/{num_samples}")
        else:
            print(f"{alg:<15} | {'N/A':<15} | {'N/A':<15} | {'N/A':<12} | 0/{num_samples}")

