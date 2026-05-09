import pandas as pd
import networkx as nx
import json
from app.core.config import (
    MODE_SPEEDS_KMH,
    CO2_KG_PER_KM,
)
WALK_MAX_Haversine_KM = 0.3
UNDERGROUND_MODES = {"Train"}

COL_NODE_ID = "id"
COL_NODE_NAME = "name"
COL_NODE_LAT = "lat"
COL_NODE_LON = "lon"
COL_NODE_TYPE = "type"

COL_EDGE_SRC = "from"
COL_EDGE_TGT = "to"
COL_EDGE_MODE = "mode"
COL_EDGE_TIME = "time"
COL_EDGE_CO2 = "co2"
COL_EDGE_PRICE = "price"
COL_EDGE_DISTANCE = "distance"
COL_EDGE_GEOMETRY = "geometry"


def _parse_node_id(node_str):
    if pd.isna(node_str):
        return None
    s = str(node_str).strip()
    if s.startswith("N"):
        return int(s[1:])
    if s.startswith("I"):
        return 1000 + int(s[1:])
    try:
        return int(s)
    except:
        return None


def _parse_geometry(geom_str):
    if pd.isna(geom_str):
        return None
    try:
        return json.loads(geom_str)
    except:
        return None


def load_graph(nodes_csv_path, edges_csv_path):
    nodes_df = pd.read_csv(nodes_csv_path)
    edges_df = pd.read_csv(edges_csv_path)

    graph = nx.MultiDiGraph()
    node_database = {}

    type_to_mode = {
        "metro": "Train",
        "bus": "Bus",
        "tram": "Tram",
        "train": "Train",
    }

    for _, row in nodes_df.iterrows():
        node_id = _parse_node_id(row[COL_NODE_ID])
        if node_id is None:
            continue
        node_type = str(row.get(COL_NODE_TYPE, "")).lower().strip()
        mode = type_to_mode.get(node_type, "Walk")
        node_database[node_id] = {
            "name": str(row.get(COL_NODE_NAME, f"Node {node_id}")),
            "lat": float(row.get(COL_NODE_LAT, 0.0)),
            "lon": float(row.get(COL_NODE_LON, 0.0)),
            "mode": mode,
            "stop_id": str(node_id),
        }

    min_price_per_km = float("inf")
    min_co2_per_km = float("inf")

    for _, row in edges_df.iterrows():
        src = _parse_node_id(row[COL_EDGE_SRC])
        tgt = _parse_node_id(row[COL_EDGE_TGT])
        if src is None or tgt is None:
            continue

        mode = str(row.get(COL_EDGE_MODE, "")).lower().strip()
        mode = "Walk" if mode == "walk" else type_to_mode.get(mode, mode.capitalize())

        distance_km = float(row.get(COL_EDGE_DISTANCE, 0.0))
        time_val = float(row.get(COL_EDGE_TIME, 0.0))
        price_val = float(row.get(COL_EDGE_PRICE, 0.0))
        co2_val = float(row.get(COL_EDGE_CO2, 0.0))
        geometry = _parse_geometry(row.get(COL_EDGE_GEOMETRY, None))

        if distance_km > 0.0001:
            min_price_per_km = min(min_price_per_km, price_val / distance_km)
            min_co2_per_km = min(min_co2_per_km, co2_val / distance_km)

        if distance_km > 0 and time_val == 0:
            speed = MODE_SPEEDS_KMH.get(mode.lower(), 20.0)
            time_val = (distance_km / speed) * 60.0

        if distance_km > 0 and co2_val == 0:
            co2_val = distance_km * CO2_KG_PER_KM.get(mode.lower(), 0.089)

        if mode == "Walk":
            u_mode = node_database.get(src, {}).get("mode", "")
            v_mode = node_database.get(tgt, {}).get("mode", "")
            if u_mode in UNDERGROUND_MODES or v_mode in UNDERGROUND_MODES:
                continue
            if distance_km > WALK_MAX_Haversine_KM:
                continue

        graph.add_edge(
            src, tgt, mode=mode, time=time_val, price=price_val,
            co2=co2_val, distance_km=distance_km, geometry=geometry
        )

    graph.graph["min_price_per_km"] = min_price_per_km if min_price_per_km != float("inf") else 0.0
    graph.graph["min_co2_per_km"] = min_co2_per_km if min_co2_per_km != float("inf") else 0.0

    return graph, node_database