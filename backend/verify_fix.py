import sys
sys.path.insert(0, '.')

import networkx as nx
from app.algorithms.dijkstra import DijkstraRouter

G = nx.MultiDiGraph()
node_db = {0: {"lat": 36.7, "lon": 3.0}, 1: {"lat": 36.71, "lon": 3.01}, 2: {"lat": 36.72, "lon": 3.02}, 3: {"lat": 36.73, "lon": 3.03}}

G.add_edge(0, 1, mode="Walk", distance_km=0.3, time=4.0, price=0.0, co2=0.0)
G.add_edge(1, 2, mode="Walk", distance_km=0.3, time=4.0, price=0.0, co2=0.0)
G.add_edge(2, 3, mode="Walk", distance_km=0.3, time=4.0, price=0.0, co2=0.0)
G.add_edge(0, 2, mode="Walk", distance_km=0.8, time=10.0, price=0.0, co2=0.0)
G.add_edge(2, 1, mode="Walk", distance_km=0.3, time=4.0, price=0.0, co2=0.0)

router = DijkstraRouter(graph=G, node_database=node_db)
result = router.find_path(0, 3, {"time": 1.0, "price": 0, "co2": 0})

print("Test result:", result)

if result is None:
    print("FAIL: No path found")
    sys.exit(1)

nodes = result["nodes"]
print(f"Path nodes: {nodes}")
print(f"Unique nodes: {set(nodes)}")
print(f"Total walk: {result['total_walk_metres']}m")

if len(nodes) != len(set(nodes)):
    print("FAIL: Loop detected in path")
    sys.exit(1)

if result["total_walk_metres"] > 1000.0:
    print("FAIL: Walk constraint violated")
    sys.exit(1)

print(f"OK: Path: {len(nodes)} stops, {result['total_walk_metres']}m walk")