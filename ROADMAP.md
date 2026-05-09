# Prioritized Action Plan

## Phase 1: Stability & Bug Fixes (Critical)
1. **Fix 404 Endpoints**: Register `dijkstra` and `bidirectional` routes in `routes.py`.
   - **Risk**: Low
   - **Impact**: Enables comparison feature.
2. **Standardize Algorithm Output**: Ensure all algorithms return `path_geometry` and consistent metrics.
   - **Risk**: Medium (requires checking Dijkstra/Bidirectional logic).
   - **Impact**: Fixes frontend rendering issues.
3. **Weight Normalization**: Implement a "lock" or auto-balancer for the Time/Price/CO2 sliders.
   - **Risk**: Low
   - **Impact**: Ensures reliable cost calculations.

## Phase 2: Algorithm & Data Quality
1. **Refactor Bidirectional BFS**: Convert to Bidirectional Dijkstra to support weighted transit edges.
   - **Risk**: High
   - **Impact**: Accurate performance benchmarking.
2. **Transfer Logic**: Implement "Stay on vehicle" cost bonus to prevent excessive transfers in `BaseRouter`.
   - **Risk**: Medium
   - **Impact**: More realistic transit routes.
3. **Data Validation Script**: Create a script to check for fragmented nodes (nodes with no outbound edges).
   - **Risk**: Low
   - **Impact**: Prevents "No path found" errors due to bad data.

## Phase 3: Infrastructure
1. **Routing Service**: Move business logic from `routes.py` to `routing_service.py` for cleaner separation.
2. **Caching**: Implement simple TTL caching for common route requests.
3. **API Documentation**: Update `api_docs.md` to reflect full request/response schemas.

