# Bug Tracker: Green Transit Router

## 🐛 Open Bugs
| ID | Title | Description | Affected Files | Status |
|----|-------|-------------|----------------|--------|
| 2  | Weight Normalization | Weights might sum to > 1.0 if not careful in the UI sliders. | `frontend/src/components/Controls/WeightSliders.jsx` | In Progress |
| 3  | Bidirectional BFS Inconsistency | `bidirectional.py` uses BFS but transit edges have varying costs. Standard BFS doesn't guarantee shortest path on weighted graphs. | `backend/app/algorithms/bidirectional.py` | Open |

## 🛠️ Fixed Bugs
| ID | Title | Root Cause | Fix |
|----|-------|------------|-----|
| 1  | 404 on Dijkstra Endpoint | Backend routes were missing the explicit endpoints expected by the frontend. | Registered `/api/route/dijkstra` and `/api/route/bidirectional` in `routes.py`. |

### Bug 2: Weight Normalization
- **Root Cause**: Frontend sliders update individual values. If the sum isn't locked or normalized on every change, the backend receives inconsistent ratios.
- **Complexity**: Medium
- **Files**: `frontend/src/components/Controls/WeightSliders.jsx`

### Bug 3: Bidirectional BFS Inconsistency
- **Root Cause**: The current implementation of `BidirectionalBFSRouter` uses a simple `deque` (BFS). Since transit edges have weights (time, price, CO2), a simple BFS will find the path with the fewest *hops*, not the lowest *weighted cost*. It should be a Bidirectional Dijkstra.
- **Complexity**: High
- **Files**: `backend/app/algorithms/bidirectional.py`

