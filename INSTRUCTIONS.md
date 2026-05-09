# AI Instructions: Green Transit Router

## Behavior & Standards
When modifying this project, adhere to the following rules:

### 1. Coding Standards
- **Python**: Follow PEP 8. Use type hints where possible. Use absolute imports (e.g., `from app.core...`).
- **JavaScript (React)**: Use functional components and hooks. Modern ES6 syntax is preferred.
- **Naming**: Use `snake_case` for Python and `camelCase` for JavaScript.
- **Documentation**: Every new function or class should have a docstring or JSDoc comment.

### 2. Technologies
- **Backend**: Flask, NetworkX (Graph library).
- **Frontend**: React 18, Vite, Tailwind CSS, Leaflet.
- **Environment**: Use `.env` files for configuration (API URLs, ports).

### 3. Critical Constraints
- **Graph Structure**: Do NOT modify the core initialization of the `MultiDiGraph` without ensuring all algorithms are updated to handle the changes.
- **Weighting**: The "greenness" calculation relies on the balance of Time, Price, and CO2. Ensure new edges or transit modes include these three metrics.
- **IDs**: Nodes are identified by integers (OSM IDs). Keep this consistency between frontend and backend.

### 4. Adding Features
- **Algorithms**: New algorithms should be added to `backend/app/algorithms/` and extend/follow the pattern in `routers.py`.
- **API Endpoints**: Always prefix with `/api/` and register via the `api_bp` Blueprint.
- **Frontend Components**: Place in `frontend/src/components/` under the appropriate sub-folder.

### 5. Testing Expectations
- **Backend**: Add tests in `backend/tests/`. Use `pytest`.
- **Frontend**: Ensure the development server runs without console errors. Validate map interactions manually if automated tests are missing.

### 6. Refactoring Safely
- Always verify the graph-loading logic in `backend/app/core/graph_loader.py` before changing data-access patterns.
- Ensure `requirements.txt` and `package.json` are updated if new dependencies are introduced.
