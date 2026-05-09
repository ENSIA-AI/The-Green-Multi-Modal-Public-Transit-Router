# Algorithms Documentation

This folder contains documentation for all routing algorithms used in the transit router backend.

## Algorithms

| Algorithm | File | Last Update | Description |
|-----------|------|------------|-------------|
| [A* Search](AStar.md) | `astar.py` | 2026-04-17 | Best-first search with heuristic |
| [Bidirectional BFS](BidirectionalBFS.md) | `bidirectional.py` | 2026-04-26 | Two-frontier BFS |
| [Dijkstra](Dijkstra.md) | `dijkstra.py` | 2026-04-28 | Uniform-cost shortest path |
| [Base Router](BaseRouter.md) | `routers.py` | 2026-04-30 | Base class and utilities |

## Last Update Per Algorithm

| Algorithm | Commit | Date | Message |
|-----------|--------|------|---------|
| A* | 6fe514a | 2026-04-17 14:33:37 | add graph builder and A* algorithm |
| Bidirectional BFS | 883e3d0 | 2026-04-26 02:30:02 | create the backend that match a demo version of frontend for testing the algorithms + biderctional(BSF) |
| Dijkstra | 326162a | 2026-04-28 17:24:20 | add the new data without tram + fix Astar problem(still under fixing) |
| Base Router | 716caad | 2026-04-30 12:42:52 | rollback commit |

## Overview

The backend implements three main shortest-path algorithms:

1. **A\*** - Uses heuristic (Haversine distance) to guide search toward the goal. Most efficient for typical routing queries.

2. **Bidirectional BFS** - Expands two frontiers simultaneously from start and goal. Good for unweighted or uniform-cost graphs.

3. **Dijkstra** - Classic uniform-cost search without heuristic. Guarantees optimal path but explores more nodes.

## Common Features

All algorithms support:
- Multi-criteria optimization (time, price, CO2)
- Multi-modal transit (Walk, Bus, Tram, Train)
- Weighted edge costs via user-provided weights
- Path reconstruction with edge metadata

## Bug Fixes (2026-04-30)

### Bug 1: Cross-building Walk Edges
- **Status:** FIXED
- **Root cause:** Walk edges used straight-line haversine distances from CSV. Two stops could be 300m apart as the crow flies but 900m by actual roads with buildings between.
- **Fix:** Filter walk edges in `graph_loader.py`: skip if distance_km > 0.3 OR if either endpoint is underground (mode == "Train").
- **Files changed:** `backend/app/core/graph_loader.py`

### Bug 2: Walk Constraint Not Enforced
- **Status:** FIXED
- **Root cause:** No algorithm tracked cumulative walk. The per-edge max_waalk filter only checked individual edges, not the total journey.
- **Fix:** State-space augmentation in all 3 algorithms. Each heap entry now tracks `(cost, node_id, cumulative_waalk_m)`. Any state exceeding 1,000m is PRUNED — not penalised.
- **Files changed:** `backend/app/algorithms/dijkstra.py`, `backend/app/algorithms/astar.py`, `backend/app/algorithms/bidirectional.py`
- **Shared helpers:** `_get_waalk_metres()`, `_exceeds_waalk_limit()`, `WALK_LIMIT_M = 1000.0`, `EPSILON = 1e-6`
- **Return shape preserved:** All algorithms still return `{"nodes", "edges", "nodes_expanded", "algorithm"}` + new `total_waalk_metres` field