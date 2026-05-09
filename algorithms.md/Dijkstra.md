# Dijkstra's Algorithm

## Overview
Dijkstra's algorithm finds the shortest path between two nodes in a weighted graph by using a priority queue. Unlike A*, it does not use a heuristic and explores all directions uniformly, guaranteeing the optimal path for any weighted graph.

## File Location
`backend/app/algorithms/dijkstra.py`

## Last Update
- **Date:** 2026-04-28 17:24:20
- **Commit:** 326162a "add the new data without tram + fix Astar problem(still under fixing)"

## Algorithm Logic

### Core Components
1. **Priority Queue:** Min-heap to always process the node with the lowest distance first
2. **Distance Table:** Tracks the known shortest distance to each node
3. **Came From Table:** Records the predecessor of each node on the shortest path
4. **Visited Check:** Skips nodes that have already been processed with a shorter distance

### Path Cost Function
```python
cost = w_time * edge.time + w_price * edge.price + w_co2 * edge.co2
```
Where weights are user-defined parameters (default: time=1.0, price=0.0, co2=0.0)

### Algorithm Steps
```
1. Initialize:
   - dist[start] = 0
   - push (0, start) to heap
   - nodes_expanded = 0

2. While heap is not empty:
   a. Pop (current_dist, current) from heap
   b. Skip if current_dist > dist[current] (outdated entry)
   c. Increment nodes_expanded
   
   d. If current == goal:
      - Reconstruct path
      - Return with metrics
      - Return edges along path
   
   e. For each out-neighbor:
      - Calculate tentative distance
      - If tentative < dist[neighbor]:
        * Update came_from
        * Update dist[neighbor]
        * Push (tentative, neighbor) to heap

3. Return None if no path found
```

### Path Reconstruction
Uses the `_reconstruct_path` method from BaseRouter:
```python
nodes_path = self._reconstruct_path(came_from, start, end)
edges_path = [(u, v, came_from_edge[v]) for u, v in zip(nodes_path, nodes_path[1:])]
```

### Key Features
- **No Heuristic:** Explores uniformly in all directions based on actual cost
- **Optimal:** Guarantees shortest path for non-negative edge weights
- **Complete:** Always finds a path if one exists
- **Multi-Criteria:** Supports weighted combination of time, price, and CO2

### Complexity
- **Time:** O((V + E) log V) with binary heap
- **Space:** O(V) for distance and predecessor tables

### Comparison with A*
| Aspect | Dijkstra | A* |
|--------|---------|-----|
| Heuristic | None | Haversine distance |
| Exploration | All directions | Toward goal |
| Efficiency | O(b^d) | O(b^(d/2)) typical |
| Optimality | Yes | Yes (with admissible h) |

## Code Reference
`dijkstra.py:6-72`