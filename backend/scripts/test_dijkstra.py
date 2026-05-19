import os
import sys

# Set up paths to import from backend/app
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPTS_DIR)
sys.path.insert(0, BACKEND_DIR)

import time
from app.core.graph_loader import load_graph
from app.algorithms.dijkstra import DijkstraRouter
from app.algorithms.astar import AStarRouter

DATA_DIR = os.path.join(BACKEND_DIR, "data", "processed")
NODES_CSV = os.path.join(DATA_DIR, "nodes.csv")
EDGES_CSV = os.path.join(DATA_DIR, "edges.csv")

def test():
    G, node_database = load_graph(NODES_CSV, EDGES_CSV)
    router = DijkstraRouter(G, node_database, max_total_walk_km=1.0)
    astar = AStarRouter(G, node_database, max_total_walk_km=1.0)
    
    start, end = 20, 100 # Random nodes
    weights = {"time": 0.33, "price": 0.33, "co2": 0.34}
    
    print(f"Testing path from {start} to {end}...")
    
    res_d = router.find_path(start, end, weights)
    print(f"Dijkstra: Found={res_d is not None}")
    
    res_a = astar.find_path(start, end, weights)
    print(f"A*: Found={res_a is not None}")

if __name__ == "__main__":
    test()
