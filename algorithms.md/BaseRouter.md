# Base Router & Shared Utilities

## Overview
The `routers.py` module provides the base class and shared utilities used by all routing algorithms (A*, Dijkstra, Bidirectional BFS). It contains core pathfinding logic, cost functions, and response formatting.

## File Location
`backend/app/algorithms/routers.py`

## Last Update
- **Date:** 2026-04-30 12:42:52
- **Commit:** 716caad "rollback commit"

This is the most recently modified algorithm file.

## Module Components

### 1. BaseRouter Class
Base class providing common pathfinding functionality.

**Methods:**
- `_reconstruct_path(came_from, start, end)` - Reconstructs the path from predecessor map
- `find_path(start, end, weights)` - Abstract method to be implemented by subclasses

### 2. Edge Cost Function
```python
def _edge_cost(edge_data, w_time, w_price, w_co2):
    return (
        w_time * edge_data.get("time", 0.0)
        + w_price * edge_data.get("price", 0.0)
        + w_co2 * edge_data.get("co2", 0.0)
    )
```

### 3. Haversine Distance
Calculates great-circle distance between two geographic points:
```python
def _haversine_m(lat1, lon1, lat2, lon2):
    r = 6_371_000.0  # Earth radius in meters
    phi1, phi2 = radians(lat1), radians(lat2)
    dphi = radians(lat2 - lat1)
    dl = radians(lon2 - lon1)
    a = sin(dphi/2)^2 + cos(phi1) * cos(phi2) * sin(dl/2)^2
    return 2 * r * asin(sqrt(a))
```

### 4. Heuristic Cost
Estimates the cost from a node to the goal:
```python
def _heuristic_cost(node_database, node_id, goal_id, weights, max_speed_kmh=40.0):
    dist_m = haversine(node, goal)
    time_estimate = dist_m / (max_speed_kmh * 1000 / 60)  # m per minute
    estimated_price = (dist_m/1000) * 10  # avg price per km
    estimated_co2 = (dist_m/1000) * 50  # avg CO2 per km
    return w_time*time + w_price*price + w_co2*co2
```

### 5. Mode Detection
Identifies the transit mode from node ID:
```python
def _virtual_mode_and_base(node_id, mode_prefixes):
    # Bus: node_id < 100000
    # Tram: 2000000 <= node_id < 3000000
    # Train: 3000000 <= node_id
    return mode, base
```

### 6. Extended A* Router
The extended AStarRouter in routers.py includes:
- **Walk distance limit:** Filters out walk edges exceeding max_walk_dist_m (default: 1000m)
- **Mode prefix handling:** Separates virtual transit nodes from real nodes
- **Full heuristic:** Uses Haversine + estimated costs

### 7. Response Formatting
```python
def route_to_json(result, node_database, mode_prefixes):
    # Returns:
    # - status: "success" or "error"
    # - metrics: {total_time, total_co2, total_price, total_distance}
    # - mode_distances: {walk: km, bus: km, train: km, ...}
    # - route_steps: [step1, step2, ...]
    # - segments: [{from, to, mode, is_transfer}]
```

## Key Features
- **Shared Base Class:** All algorithms inherit from `BaseRouter`
- **Reusable Utilities:** Cost functions and heuristics shared across implementations
- **Response Normalization:** `route_to_json` provides consistent API response format
- **Mode-Aware:** Handles multi-modal transit (Bus, Tram, Train, Walk)

## Code Reference
`routers.py:1-280`