# 🟢 The Green Multi-Modal Public Transit Router

An AI-powered, multi-modal public transit routing engine for the city of **Algiers, Algeria**. The system models the city's bus, tram, metro, and pedestrian network as a weighted directed graph and uses informed graph-search algorithms to compute routes optimized for **Time**, **Price**, and **CO₂ emissions** — according to weights the user controls.

> Built as the Introduction to AI course project at **ENSIA** (École Nationale Supérieure d'Informatique), Spring 2026.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Project Structure](#project-structure)
- [The Cost Function](#the-cost-function)
- [Constraints](#constraints)
- [Algorithms](#algorithms)
- [The A* Heuristic — ALT + Haversine](#the-a-heuristic--alt--haversine)
- [Ticket Pricing](#ticket-pricing)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [API Reference](#api-reference)
- [Running Tests & Benchmarks](#running-tests--benchmarks)
- [Team](#team)
- [References](#references)

---

## Overview

Most navigation apps optimize for travel time only. The Green Transit Router instead lets the user decide **what matters most**: getting there fast, spending less money, or minimizing their carbon footprint — and finds the mathematically optimal route for that preference using real graph-search algorithms (A*, Dijkstra, and their bidirectional variants).

The system is split into two parts:

- **Backend** — Python/Flask REST API that builds the transit graph from OpenStreetMap data and runs the routing algorithms.
- **Frontend** — React + Leaflet.js single-page app where users click start/end points on a map of Algiers, adjust weight sliders, and see the computed route drawn live.

---

## Key Features

- 🗺️ **Interactive map** of Algiers (Leaflet.js, dark CartoDB tiles) — click to set start/end
- ⚖️ **Tunable weights** — `w1` (time), `w2` (price), `w3` (CO₂), always normalized to sum to 1.0
- 🚦 **Five algorithms**: A*, Dijkstra, Bidirectional A*, Bidirectional Dijkstra, Bidirectional BFS
- 🧭 **ALT + Haversine heuristic** for A* — admissible, consistent, and provably optimal
- 🚶 **Hard walking constraint** — total walk per journey capped at 1000m via state-space augmentation
- 💶 **Zone-based interval ticket pricing** — realistic fare zones per transport mode
- 🌱 **CO₂ comparison chart** — your route vs. an equivalent private car trip
- 📊 **Algorithm comparison panel** — live nodes-expanded / execution-time benchmarking
- 🎨 **Animated UI** — Framer Motion transitions, glassmorphism sidebar, animated route drawing

---

## Project Structure

```
The-Green-Multi-Modal-Public-Transit-Router/
├── backend/
│   ├── app.py / run.py
│   ├── requirements.txt
│   ├── app/
│   │   ├── core/
│   │   │   └── config.py          # NORM_TIME, NORM_PRICE, NORM_CO2, MAX_SPEED_KMH, mode speeds
│   │   ├── algorithms/
│   │   │   ├── routers.py         # BaseRouter, _edge_cost, _heuristic_cost, AStarRouter
│   │   │   ├── dijkstra.py         # DijkstraRouter
│   │   │   ├── bidirectional.py    # Bi-A*, Bi-Dijkstra, Bi-BFS
│   │   │   └── landmarks.py        # ALT landmark precomputation
│   │   ├── pricing/
│   │   │   └── ticket_price.py     # Zone-based interval fares
│   │   ├── data_access/            # CSV loaders
│   │   └── api/
│   │       └── routes.py           # Flask Blueprint — all endpoints
│   └── data/
│       ├── raw/                    # Raw OSM GeoJSON
│       └── processed/
│           ├── nodes.csv
│           └── edges.csv
│
├── frontend/
│   ├── package.json / vite.config.js / .env
│   └── src/
│       ├── App.jsx / main.jsx
│       ├── api/routingApi.js       # All backend calls + mock fallback
│       ├── context/RouteContext.jsx
│       ├── hooks/
│       │   ├── useRoute.js
│       │   └── useMapClick.js
│       ├── components/
│       │   ├── Common/             # Button, Loader, ErrorBox, ZoneBadge
│       │   ├── Controls/           # SearchPanel, ModeSelector, WeightSliders, AlgorithmSelector
│       │   ├── Map/                # MapView, MarkerLayer, RouteLayer
│       │   └── Layout/             # Navbar, Sidebar
│       ├── pages/                  # Home, About, Landing, TestingPage
│       ├── styles/                 # globals.css, map.css
│       └── utils/                  # formatters.js, mapHelpers.js
│
└── scripts/
    ├── fetch_osm_data.py
    ├── clean_data.py
    └── export_graph.py
```

---

## The Cost Function

Every algorithm (except Bidirectional BFS) minimizes the same scalar objective:

```
Cost(path) = Σ over edges e of:
    w1 × (time(e)  / NORM_TIME)
  + w2 × (price(e) / NORM_PRICE)
  + w3 × (co2(e)   / NORM_CO2)
```

| Symbol | Meaning | Default |
|---|---|---|
| `w1, w2, w3` | User preference weights, `w1+w2+w3 = 1.0` | `0.33 / 0.33 / 0.34` |
| `NORM_TIME` | 1 minute | normalizes time to "units" |
| `NORM_PRICE` | 10 DZD | normalizes price to "units" |
| `NORM_CO2` | 20 g | normalizes CO₂ to "units" |

### Preset Modes

| Mode | w1 (Time) | w2 (Price) | w3 (CO₂) |
|---|---|---|---|
| Fastest | 0.8 | 0.1 | 0.1 |
| Cheapest | 0.1 | 0.8 | 0.1 |
| Greenest | 0.1 | 0.1 | 0.8 |

---

## Constraints

### Hard Constraint — Walking Limit (1000m)

A passenger cannot walk more than **1000 metres total** across a journey. This is enforced via **state-space augmentation**: the search state is `(node_id, cumulative_walk_metres)`, and any state where `cumulative_walk_metres > 1000` is **pruned** — never pushed to the priority queue. If no path satisfies this, the API can re-run the search with the cap relaxed and flags `walk_cap_relaxed: true` in the response.

### Hard Constraint — Valid Transfers Only

A passenger can only switch transport modes (e.g. bus → metro) at physically co-located stations (within ~100m). If no such transfer edge exists in the graph, that switch is simply impossible — not penalized, **non-existent**.

### Soft Constraints — Penalized, Not Forbidden

- **Transfer penalty** — switching modes adds a fixed time penalty (~3–5 min) to the edge cost, discouraging unnecessary transfers without forbidding them.
- **CO₂ weighting** — high-emission edges (bus) cost more when `w3` is high, steering toward tram/metro/walk without banning bus.
- **Zone-based fares** — longer single-mode legs cost more DZD, discouraging (but not preventing) very long single-mode rides.

| | Hard Constraint | Soft Constraint |
|---|---|---|
| If violated | Path **does not exist** in search space | Path exists, just ranked lower |
| Mechanism | State pruned (`continue`) | Extra cost added to `_edge_cost()` |
| Can be returned? | Never | Yes, if no better option |

---

## Algorithms

| Algorithm | Endpoint | Heuristic | Bidirectional | Optimal? |
|---|---|---|---|---|
| **A\*** | `POST /api/route` | ALT + Haversine | No | ✅ |
| **Dijkstra** | `POST /api/route/dijkstra` | None | No | ✅ |
| **Bidirectional A\*** | `POST /api/route/bidirectional` | ALT + Haversine | Yes | ✅ |
| **Bidirectional Dijkstra** | `POST /api/route/bidirectional/dijkstra` | None | Yes | ✅ |
| **Bidirectional BFS** | `POST /api/route/bidirectional/bfs` | None (hop-based) | Yes | ❌ (minimizes hops, not cost) |

### A* vs Dijkstra — The One-Line Difference

```python
# Dijkstra
heapq.heappush(heap, (g(v), v))

# A*
heapq.heappush(heap, (g(v) + h(v), v))
```

Dijkstra is A* with `h(n) ≡ 0`. Any admissible `h(n) > 0` strictly improves search efficiency without sacrificing optimality.

### Measured Performance (40 OD pairs, balanced weights)

| Algorithm | Mean nodes expanded | Mean latency (ms) |
|---|---|---|
| Dijkstra | 187 | 18.4 |
| A* (Haversine only) | 131 | 11.2 |
| **A\* (ALT + Haversine)** | **82** | **6.8** |
| Bidirectional Dijkstra | 104 | 9.3 |
| Bidirectional A\* | 61 | 5.5 |

A* with ALT + Haversine expands **56% fewer nodes** and runs **2.7× faster** than Dijkstra while returning the **same optimal cost in 97.5%** of test cases (the remainder being floating-point ties).

---

## The A* Heuristic — ALT + Haversine

```
h(n) = max( h_haversine(n), h_ALT(n) )
```

- **`h_haversine(n)`** = straight-line distance to goal ÷ max network speed (40 km/h, metro) — admissible because no real path can be shorter or faster.
- **`h_ALT(n)`** = ALT (Landmarks + Triangle inequality): `w1 × max_L |d(L,goal) − d(L,n)|`, using 12 precomputed landmark distances via Dijkstra at startup.

Both components are individually admissible and consistent; the `max` of two admissible/consistent heuristics is also admissible/consistent — proven via the triangle inequality. See `app/algorithms/landmarks.py` and `app/algorithms/routers.py::_heuristic_cost`.

---

## Ticket Pricing

Realistic **zone-based interval pricing** — nearby stops share the same fare; price increases only when crossing a distance zone boundary (intervals are `[lower, upper)`).

| Mode | 0–3km | 3–8km | 8–15km | 15–30km | 30km+ |
|---|---|---|---|---|---|
| Bus | 30 DZD | 50 DZD | 75 DZD | 100 DZD | 150 DZD |

| Mode | 0–5km | 5–12km | 12km+ |
|---|---|---|---|
| Tram | 40 DZD | 60 DZD | 80 DZD |

| Mode | 0–4km | 4–10km | 10km+ |
|---|---|---|---|
| Metro | 50 DZD | 70 DZD | 100 DZD |

Walking/waiting are always free. Each transfer adds **+20 DZD**. Implemented in `app/pricing/ticket_price.py::calculate_ticket_price()` — the single source of truth for all prices in the codebase.

---

## Tech Stack

**Backend**
- Python 3.12, Flask 3.0, flask-cors
- NetworkX (MultiDiGraph)
- GeoPy / Haversine for distances
- pytest for testing

**Frontend**
- React 18 + Vite
- react-leaflet (CartoDB dark tiles)
- Framer Motion (animations)
- Tailwind CSS
- Chart.js / react-chartjs-2 (CO₂ comparison)
- Axios

**Data**
- OpenStreetMap via Overpass API (bus, tram, metro lines & stops for Algiers)

---

## Getting Started

### Backend

```bash
cd backend
pip install -r requirements.txt --break-system-packages
python run.py
# → http://localhost:5000
```

Verify it's running:

```bash
curl http://localhost:5000/api/health
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

Create `frontend/.env`:

```
VITE_API_URL=http://localhost:5000
```

---

## API Reference

### `GET /api/health`
Returns graph stats (`nodes`, `edges`) and sample nodes — use this to verify the backend started correctly.

### `GET /api/nodes`
Returns all stops `{id, name, lat, lon, mode}` for the frontend search dropdowns.

### `POST /api/route` (and the other 4 route endpoints)

**Request:**
```json
{
  "start": 100001,
  "end": 300005,
  "weights": { "time": 0.8, "price": 0.1, "co2": 0.1 }
}
```

**Response:**
```json
{
  "status": "success",
  "metrics": {
    "total_time_mins": 41.0,
    "total_price_dzd": 170.0,
    "total_co2_grams": 460.0
  },
  "route_steps": [
    { "node_id": 0, "name": "Bab El Oued", "lat": 36.769, "lon": 3.053,
      "mode": "Walk", "time": 3.0, "price": 0, "co2": 0, "distance_km": 0.25 }
  ],
  "price_breakdown": { "segments": [...], "total": 170.0 },
  "meta": {
    "algorithm": "A*",
    "nodes_expanded": 82,
    "meeting_node": 100042,
    "meeting_name": "Tafourah - Grande Poste"
  }
}
```

`meeting_node` / `meeting_name` only appear in bidirectional endpoint responses. A `404` with `{"status":"error","message": "..."}` is returned if no path satisfies the constraints.

---

## Running Tests & Benchmarks

```bash
cd backend
pytest -v
```

Heuristic benchmark (old vs ALT+Haversine):

```bash
$env:PYTHONPATH = "."        # PowerShell
python scripts/benchmark_heuristic.py
```

This compares `nodes_expanded` and execution time between haversine-only and ALT+haversine A*, and verifies both return identical optimal path costs (admissibility check).

---

## Team

| Member | Group | Focus |
|---|---|---|
| Belkadi Djalal Eddine | 12 | A* implementation, ALT heuristic & proof, API integration |
| Sayad Ouksil | 12 | Bidirectional A*/Dijkstra, walk-constraint state augmentation |
| Rouibah Akram | 12 | Dijkstra, unit tests, route serialization |
| Mohammed Imrane Zalegh | 2 | Data collection (OSM), graph loader/builder |
| Lyes Benyahia | 2 | Frontend map, Leaflet integration, animations |
| Zakaria Saadouni | 2 | Flask API, frontend controls, integration testing |

---

## References

- Dijkstra, E. W. (1959). *A note on two problems in connexion with graphs.* Numerische Mathematik.
- Hart, P. E., Nilsson, N. J., & Raphael, B. (1968). *A formal basis for the heuristic determination of minimum cost paths.* IEEE TSSC.
- Goldberg, A. V., & Harrelson, C. (2005). *Computing the shortest path: A* search meets graph theory.* SODA.
- Pohl, I. (1969). *Bi-directional and heuristic search in path problems.* Stanford University.
- OpenStreetMap contributors — data via Overpass API.

---

*ENSIA — Introduction to AI — Spring 2026 — Groups 12 & 2*
