# Datasets: Green Transit Router

## 🚍 1. Nodes Dataset
- **File Location**: `backend/data/processed/nodes.csv`
- **Format**: CSV
- **Usage**: Loaded by `graph_loader.py` into a dictionary used for node lookup and map visualization.

### Schema
| Field | Type | Description |
|-------|------|-------------|
| `id` | String | Unique identifier (e.g., `N1`, `N2`). Prefixed with 'N' (Nodes) or 'I' (Intersections/Transfer points). |
| `name` | String | Human-readable name of the station or stop. |
| `type` | String | Type of transit node (e.g., `metro`, `bus`, `tram`). |
| `lat` | Float | Latitude for spatial routing and visualization. |
| `lon` | Float | Longitude for spatial routing and visualization. |

### Data Issues & Risks
- **Node ID Parsing**: The `_parse_node_id` function in `graph_loader.py` converts "N1" to integer `1` and "I1" to `1001`. If a raw integer ID ever matches these generated IDs, collisions will occur.
- **Missing Names**: Some nodes might lack descriptive names, defaulting to "Node {id}".

---

## 🛤️ 2. Edges Dataset
- **File Location**: `backend/data/processed/edges.csv`
- **Format**: CSV
- **Usage**: Defines the graph connectivity and costs (Time, Price, CO2) for all algorithms.

### Schema
| Field | Type | Description |
|-------|------|-------------|
| `from` | String | Source Node ID. |
| `to` | String | Target Node ID. |
| `mode` | String | Transit mode (e.g., `metro`, `bus`, `walk`). |
| `distance` | Float | Distance in kilometers. |
| `time` | Float | Travel time in minutes. |
| `price` | Float | Ticket cost in local currency (DZD). |
| `co2` | Float | CO2 emissions in grams (estimated). |
| `geometry` | JSON string | Array of [lat, lon] pairs for map rendering. |
| `geometry_type` | String | Type of geometry (e.g., `metro`, `bus`). |

### Data Issues & Risks
- **Cost Directionality**: If the graph is missing the reverse edge for a bi-directional line, routing will fail one-way.
- **Walk Mode**: Walking edges are critical for "multi-modal" transfers. If transfer edges are missing between a Bus stop and a Metro station that are physically close, the graph becomes fragmented.
- **Price/CO2 Estimates**: Currently likely static estimates based on distance. Inaccuracies here directly impact the "Green" routing quality.

---

## 🗺️ 3. Raw OSM Data
- **File Location**: `backend/data/raw/algeria_osm.json`
- **Format**: JSON (Overpass API export)
- **Usage**: Used by `scripts/clean_data.py` (assumed) to generate the processed CSVs.

### Schema
- Standard OpenStreetMap JSON format (elements, nodes, ways, relations).

### Risks
- **Update Frequency**: Stale data if the city transit network changes.
- **Incomplete Tags**: Missing `maxspeed` or `operator` tags can lead to poor time/price estimations during processing.
