## 🎯 Current Focus
Stabilizing the comparison logic between A*, Dijkstra, and Bidirectional routing algorithms.

## 🔍 Key Insights
- **Architecture**: The system uses a `MultiDiGraph` to allow different transit modes on the same route. Cost calculation is unified, but return formats are currently inconsistent.
- **Logic Inconsistency**: `AStar` and `Dijkstra` use weighted costs, while `Bidirectional` currently uses simple BFS (jump-count), leading to non-optimal "green" routes.
- **Frontend-Backend Mismatch**: Frontend expects 3 API endpoints, but only 1 is fully active.

## ⚠️ Weak Points
- **Fragmented Routing Logic**: `routes.py` is doing too much; `routing_service.py` is unused.
- **Data Risk**: Node ID collision risk (N1 vs I1 mapping to same integers if not careful).
- **Map Rendering**: `path_geometry` is missing or malformed in non-A* algorithms.

## 🚀 Immediate Next Actions
1. Implement `routing_service.py` to decouple API from algorithm instantiation.
2. Sync the return schema for A* and Bidirectional algorithms to match the new Dijkstra segments.
3. Fix the weight normalization in the frontend sliders.

## ❓ Open Questions
- Should we prioritize "Number of Transfers" as a weight?
- Is the 1km "Walking Limit" sufficient for all urban transit scenarios?

