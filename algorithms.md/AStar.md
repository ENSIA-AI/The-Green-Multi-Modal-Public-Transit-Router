# A* Algorithm

## Overview
The A* algorithm is a best-first search algorithm that finds the shortest path between two nodes in a weighted graph. It combines the actual cost from the start node (like Dijkstra) with a heuristic estimate to the goal node, making it more efficient than Dijkstra for pathfinding.

## File Location
`backend/app/algorithms/astar.py`

## Last Update
- **Date:** 2026-04-17 14:33:37
- **Commit:** 6fe514a "add graph builder and A* algorithm"

**Note:** This file was later modified in commit 326162a but was rolled back in commit 716caad.

## Algorithm Logic

### Core Components
1. **Priority Queue (Open List):** Uses a min-heap to always expand the node with the lowest f-score first
2. **g-score:** The actual cost from the start node to the current node
3. **h-score:** The heuristic estimate from the current node to the goal (using Haversine distance)
4. **f-score:** The sum of g-score and h-score: f(n) = g(n) + h(n)

### Path Cost Function
The edge cost is computed as a weighted combination:
```python
cost = w_time * edge.time + w_price * edge.price + w_co2 * edge.co2
```

### Heuristic (Haversine Distance)
Uses the Haversine formula to estimate straight-line distance between two geographic points:
```python
distance = 2 * R * arcsin(sqrt(sin(dlat/2)^2 + cos(lat1) * cos(lat2) * sin(dlon/2)^2))
```
Where R = 6,371,000 meters (Earth's radius)

### Algorithm Steps
```
1. Initialize: g_score[start] = 0, push (0, start) to heap
2. While heap is not empty:
   a. Pop node with lowest f-score
   b. If node == goal: reconstruct path and return
   c. For each neighbor:
      - Calculate tentative g_score
      - If tentative < current g_score:
        * Update parent and edge info
        * Calculate f = tentative + heuristic
        * Push to heap
3. Return None if no path found
```

### Key Features
- **Optimality:** Guarantees the shortest path if the heuristic is admissible (never overestimates)
- **Completeness:** Always finds a path if one exists
- **Weighted Multi-Criteria:** Supports time, price, and CO2 optimization via weights

## Code Reference
`astar.py:11-48`