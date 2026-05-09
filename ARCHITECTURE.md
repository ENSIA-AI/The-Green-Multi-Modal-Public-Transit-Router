# Architecture: Green Multi-Modal Public Transit Router

## Overall Purpose
A multi-modal transit routing engine that optimizes for Time, Price, and CO2 emissions using various graph algorithms (A*, Dijkstra, Bidirectional BFS). It allows users to find "green" routes through urban transit networks.

## Main Components

### Backend (Python/Flask)
- **API Layer**: Exposes endpoints for routing (`/api/route`, `/api/route/bidirectional`, etc.) and data retrieval.
- **Service Layer**: `routing_service.py` (Currently a placeholder, logic resides in `routes.py`).
- **Algorithms**: Implementations of A*, Dijkstra, and Bidirectional BFS.
  - All algorithms inherit from `BaseRouter`.
  - Shared cost function: `_edge_cost(time, price, co2)`.
- **Core (Graph Management)**: Handles building the graph from CSV data.
  - `graph_loader.py`: Parses "N" and "I" prefixes into integers.
  - `MultiDiGraph`: Supports multiple edges (different modes) between the same nodes.

### Frontend (React/Vite)
- **State Management**: `RouteContext.jsx` manages coordinates, selected algorithm, weights, and results for comparison.
- **Map View**: `react-leaflet`. Renders `path_geometry` from API responses.
- **Business Logic**: Weights are normalized in the frontend before being sent to the backend.

## Data Flow
1. **Loading**: `graph_loader.py` reads CSVs -> maps IDs (N1 -> 1) -> builds `networkx.MultiDiGraph`.
2. **Request**: `SearchPanel.jsx` -> `useRoute.js` hook -> `routingApi.js` -> POST `/api/route`.
3. **Processing**: `routes.py` parses JSON -> Instantiates `AStarRouter`/`DijkstraRouter` -> calls `find_path`.
4. **Weighted Cost**: Cost = $W_{time} \cdot T + W_{price} \cdot P + W_{co2} \cdot C$.
5. **Response**: Returns metrics, segments, and `path_geometry`.
6. **Visualization**: `RouteLayer.jsx` clears old paths and draws the new polyline.


## External Dependencies
- **Backend**: Flask, NetworkX, Pandas, Geopy, Flask-CORS.
- **Frontend**: React, Vite, Leaflet, Axios, Framer Motion, Tailwind CSS.

## Key Design Patterns
- **Blueprint Pattern (Flask)**: Modularized API routes.
- **Strategy Pattern (implicit)**: Multiple routing algorithms can be swapped or compared.
- **Multi-Modal Graph**: Edges categorized by transport mode (Bus, Tram, Train, Walking) with specific costs.

## System Diagram (High Level)
```
[ Frontend (React) ] <---> [ Backend (Flask) ]
      |                         |
      v                         v
[ Leaflet Map ]          [ NetworkX Graph ]
                                |
                         [ CSV Data Files ]
```
