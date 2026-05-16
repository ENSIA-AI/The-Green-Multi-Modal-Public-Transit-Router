import os
import sys
import time
import random
import pandas as pd

# Set up paths to import from backend/app
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

from app.core.graph_loader import load_graph
from app.algorithms.astar import AStarRouter
from app.algorithms.bidirectional import (
    BidirectionalAStarRouter,
    BidirectionalBFSRouter,
    BidirectionalDijkstraRouter,
)
from app.algorithms.dijkstra import DijkstraRouter
from app.algorithms.landmarks import precompute_landmark_distances

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
NODES_CSV = os.path.join(DATA_DIR, "nodes.csv")
EDGES_CSV = os.path.join(DATA_DIR, "edges.csv")

def main():
    print("=== Multi-Modal Router Benchmark ===")
    print("Loading graph data...")
    G, node_database = load_graph(NODES_CSV, EDGES_CSV)
    print(f"Graph loaded: {G.number_of_nodes()} nodes, {G.number_of_edges()} edges")

    print("[ALT] Precomputing landmark distances...")
    landmark_dists = precompute_landmark_distances(G, node_database, k=12)
    print(f"[ALT] Done. {len(landmark_dists)} landmarks ready.")

    def create_algorithms(walk_km):
        return {
            "Dijkstra": DijkstraRouter(G, node_database, max_total_walk_km=walk_km),
            "A*": AStarRouter(G, node_database, max_total_walk_km=walk_km, landmark_dists=landmark_dists),
            "Bi-Dijkstra": BidirectionalDijkstraRouter(G, node_database, max_total_walk_km=walk_km),
            "Bi-A*": BidirectionalAStarRouter(G, node_database, max_total_walk_km=walk_km, landmark_dists=landmark_dists),
            "Bi-BFS": BidirectionalBFSRouter(G, node_database, max_total_walk_km=walk_km),
        }

    nodes = list(G.nodes())
    num_samples = 500
    samples = []
    
    # Select 500 random pairs of nodes
    # New seed for different random cases
    random.seed(99)
    while len(samples) < num_samples:
        start = random.choice(nodes)
        end = random.choice(nodes)
        if start != end:
            samples.append((start, end))

    # Weight settings (balanced)
    weights = {"time": 0.33, "price": 0.33, "co2": 0.34}
    results = []

    # Create routers once and reuse them (stateless find_path)
    routers_strict = create_algorithms(1.0)
    routers_relaxed = create_algorithms(-1.0)

    print(f"Running benchmark: {num_samples} samples x 5 algorithms...")

    for i, (start, end) in enumerate(samples):
        if (i + 1) % 10 == 0:
            print(f"Sample {i+1}/{num_samples}...")
        
        for name in routers_strict.keys():
            try:
                # 1. Try Strict (1.0km walk)
                t_start = time.perf_counter()
                result = routers_strict[name].find_path(start, end, weights)
                t_end = time.perf_counter()
                
                execution_time_ms = (t_end - t_start) * 1000.0
                nodes_expanded = result.get("nodes_expanded", 0) if result else 0
                state_expansions = result.get("state_expansions", 0) if result else 0
                
                relaxed = False
                # 2. Try Relaxed if Strict failed
                if result is None:
                    t_start_rel = time.perf_counter()
                    result = routers_relaxed[name].find_path(start, end, weights)
                    t_end_rel = time.perf_counter()
                    
                    execution_time_ms += (t_end_rel - t_start_rel) * 1000.0
                    nodes_expanded += result.get("nodes_expanded", 0) if result else 0
                    state_expansions += result.get("state_expansions", 0) if result else 0
                    relaxed = True

                # Debug bottleneck detection
                if execution_time_ms > 100 or (i + 1) % 10 == 0:
                    print(f"  [{name}] {execution_time_ms:.2f}ms | {nodes_expanded} nodes | {state_expansions} states {'(relaxed)' if relaxed else ''}")

                if result:
                    results.append({
                        "sample_id": i,
                        "algorithm": name,
                        "execution_time_ms": execution_time_ms,
                        "nodes_expanded": nodes_expanded,
                        "state_expansions": state_expansions,
                        "path_length": len(result.get("nodes", [])),
                        "found": True,
                        "relaxed": relaxed
                    })
                else:
                    results.append({
                        "sample_id": i,
                        "algorithm": name,
                        "execution_time_ms": execution_time_ms,
                        "nodes_expanded": nodes_expanded,
                        "state_expansions": state_expansions,
                        "path_length": 0,
                        "found": False,
                        "relaxed": relaxed
                    })
            except Exception as e:
                print(f"Error in {name} on sample {i}: {e}")

    # Output analysis
    df = pd.DataFrame(results)
    
    # Save raw results
    output_path = os.path.join(BACKEND_DIR, "benchmark_results.csv")
    df.to_csv(output_path, index=False)
    
    # Generate Summary
    # Filter only successful routes for time/expansion comparison
    successful_df = df[df["found"] == True]
    summary = successful_df.groupby("algorithm").agg({
        "execution_time_ms": ["mean", "median", "max"],
        "nodes_expanded": ["mean", "median", "max"],
        "found": "count" 
    }).round(4)

    print("\n" + "="*50)
    print("BENCHMARK SUMMARY (Successful Routes Only)")
    print("="*50)
    print(summary)
    print("="*50)
    print(f"Total samples: {num_samples}")
    print(f"Raw data saved to: {output_path}")

if __name__ == "__main__":
    main()
