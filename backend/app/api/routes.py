from flask import Blueprint, request, jsonify
from app.algorithms.routers import AStarRouter, route_to_json
from app.algorithms.bidirectional import (
    BidirectionalAStarRouter,
    BidirectionalBFSRouter,
    BidirectionalDijkstraRouter,
)
from app.algorithms.dijkstra import DijkstraRouter
from app.core.config import NORM_TIME, NORM_PRICE, NORM_CO2
import math

api_bp = Blueprint("api", __name__, url_prefix="/api")

G = None
node_database = None


def init_routes(graph, node_db):
    global G, node_database
    G = graph
    node_database = node_db


def parse_route_request():
    body = request.get_json(force=True, silent=True)
    if not body:
        return None, None, None, "Request body must be valid JSON"

    try:
        start = int(body["start"])
        end = int(body["end"])
    except (KeyError, ValueError, TypeError):
        return None, None, None, "Fields 'start' and 'end' must be integers"

    raw_w = body.get("weights", {})
    w_time = float(raw_w.get("time", 0.33))
    w_price = float(raw_w.get("price", 0.33))
    w_co2 = float(raw_w.get("co2", 0.34))

    total = w_time + w_price + w_co2
    if total > 0:
        w_time /= total
        w_price /= total
        w_co2 /= total
    else:
        w_time, w_price, w_co2 = 0.33, 0.33, 0.34

    weights = {"time": w_time, "price": w_price, "co2": w_co2}

    if G and start not in G:
        return None, None, None, f"Start node {start} not found in graph"
    if G and end not in G:
        return None, None, None, f"End node {end} not found in graph"

    return start, end, weights, None


def build_route_response(result, algorithm_name):
    base = route_to_json(result, node_database)
    if base.get("status") == "error":
        return base

    total = round(base.get("metrics", {}).get("total_price_dzd", 0), 2)
    subtotal = round(total * 0.85, 2)
    tax = round(total - subtotal, 2)

    price_breakdown = {
        "segments": base.get("segments", []),
        "total": total,
        "subtotal": subtotal,
        "tax": tax,
    }

    base["price_breakdown"] = price_breakdown
    base["meta"] = {
        "algorithm": algorithm_name,
        "nodes_expanded": result.get("nodes_expanded", 0),
        "weights_used": result.get("weights", {}),
        "normalization_factors": {
            "time_minutes_per_unit": NORM_TIME,
            "price_dzd_per_unit": NORM_PRICE,
            "co2_grams_per_unit": NORM_CO2,
        },
    }

    return base


@api_bp.route("/route", methods=["POST"])
def astar_route():
    start, end, weights, err = parse_route_request()
    if err:
        return jsonify({"status": "error", "message": err}), 400

    try:
        # Soft walking constraint: try <=1km first, then relax only if needed.
        router = AStarRouter(graph=G, node_database=node_database, max_total_walk_km=1.0)
        result = router.find_path(start, end, weights)
        relaxed_walk_cap = False
        if result is None:
            relaxed_router = AStarRouter(graph=G, node_database=node_database, max_total_walk_km=-1.0)
            result = relaxed_router.find_path(start, end, weights)
            relaxed_walk_cap = result is not None
        if result is None:
            return jsonify({
                "status": "error",
                "message": "No path found between these two points."
            }), 404

        result["weights"] = weights
        response = build_route_response(result, "A* Search")
        response["meta"]["walk_cap_km"] = 1.0
        response["meta"]["walk_cap_relaxed"] = relaxed_walk_cap
        return jsonify(response), 200

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@api_bp.route("/route/bidirectional", methods=["POST"])
def bidirectional_route():
    start, end, weights, err = parse_route_request()
    if err:
        return jsonify({"status": "error", "message": err}), 400

    try:
        # Soft walking constraint: try <=1km first, then relax only if needed.
        router = BidirectionalAStarRouter(graph=G, node_database=node_database, max_total_walk_km=1.0)
        result = router.find_path(start, end, weights)
        relaxed_walk_cap = False
        if result is None:
            relaxed_router = BidirectionalAStarRouter(
                graph=G, node_database=node_database, max_total_walk_km=-1.0
            )
            result = relaxed_router.find_path(start, end, weights)
            relaxed_walk_cap = result is not None
        if result is None:
            return jsonify({
                "status": "error",
                "message": "No path found between these two points."
            }), 404

        result["weights"] = weights
        response = build_route_response(result, "Bidirectional A*")

        meeting_id = result.get("meeting_node")
        response["meta"]["meeting_node"] = meeting_id
        response["meta"]["meeting_name"] = (
            node_database.get(meeting_id, {}).get("name", "Unknown")
            if meeting_id is not None else None
        )
        response["meta"]["walk_cap_km"] = 1.0
        response["meta"]["walk_cap_relaxed"] = relaxed_walk_cap

        return jsonify(response), 200

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@api_bp.route("/route/bidirectional/bfs", methods=["POST"])
def bidirectional_bfs_route():
    start, end, weights, err = parse_route_request()
    if err:
        return jsonify({"status": "error", "message": err}), 400

    try:
        router = BidirectionalBFSRouter(graph=G, node_database=node_database, max_total_walk_km=1.0)
        result = router.find_path(start, end, weights)
        relaxed_walk_cap = False
        if result is None:
            relaxed_router = BidirectionalBFSRouter(
                graph=G, node_database=node_database, max_total_walk_km=-1.0
            )
            result = relaxed_router.find_path(start, end, weights)
            relaxed_walk_cap = result is not None
        if result is None:
            return jsonify({"status": "error", "message": "No path found between these two points."}), 404

        result["weights"] = weights
        response = build_route_response(result, "Bidirectional BFS")
        meeting_id = result.get("meeting_node")
        response["meta"]["meeting_node"] = meeting_id
        response["meta"]["meeting_name"] = (
            node_database.get(meeting_id, {}).get("name", "Unknown") if meeting_id is not None else None
        )
        response["meta"]["walk_cap_km"] = 1.0
        response["meta"]["walk_cap_relaxed"] = relaxed_walk_cap
        return jsonify(response), 200

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@api_bp.route("/route/bidirectional/dijkstra", methods=["POST"])
def bidirectional_dijkstra_route():
    start, end, weights, err = parse_route_request()
    if err:
        return jsonify({"status": "error", "message": err}), 400

    try:
        router = BidirectionalDijkstraRouter(graph=G, node_database=node_database, max_total_walk_km=1.0)
        result = router.find_path(start, end, weights)
        relaxed_walk_cap = False
        if result is None:
            relaxed_router = BidirectionalDijkstraRouter(
                graph=G, node_database=node_database, max_total_walk_km=-1.0
            )
            result = relaxed_router.find_path(start, end, weights)
            relaxed_walk_cap = result is not None
        if result is None:
            return jsonify({"status": "error", "message": "No path found between these two points."}), 404

        result["weights"] = weights
        response = build_route_response(result, "Bidirectional Dijkstra")
        meeting_id = result.get("meeting_node")
        response["meta"]["meeting_node"] = meeting_id
        response["meta"]["meeting_name"] = (
            node_database.get(meeting_id, {}).get("name", "Unknown") if meeting_id is not None else None
        )
        response["meta"]["walk_cap_km"] = 1.0
        response["meta"]["walk_cap_relaxed"] = relaxed_walk_cap
        return jsonify(response), 200

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@api_bp.route("/route/dijkstra", methods=["POST"])
def dijkstra_route():
    start, end, weights, err = parse_route_request()
    if err:
        return jsonify({"status": "error", "message": err}), 400

    try:
        # Soft walking constraint: try <=1km first, then relax only if needed.
        router = DijkstraRouter(graph=G, node_database=node_database, max_total_walk_km=1.0)
        result = router.find_path(start, end, weights)
        relaxed_walk_cap = False
        if result is None:
            relaxed_router = DijkstraRouter(graph=G, node_database=node_database, max_total_walk_km=-1.0)
            result = relaxed_router.find_path(start, end, weights)
            relaxed_walk_cap = result is not None
        if result is None:
            return jsonify({
                "status": "error",
                "message": "No path found between these two points."
            }), 404

        result["weights"] = weights
        response = build_route_response(result, "Dijkstra")
        response["meta"]["walk_cap_km"] = 1.0
        response["meta"]["walk_cap_relaxed"] = relaxed_walk_cap
        return jsonify(response), 200

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@api_bp.route("/health", methods=["GET"])
def health():
    if G is None:
        return jsonify({"status": "error", "message": "Graph not loaded"}), 500
    
    sample_nodes = []
    if node_database:
        for nid, data in list(node_database.items())[:3]:
            sample_nodes.append({"id": nid, **data})
    
    return jsonify({
        "status": "ok",
        "nodes": G.number_of_nodes() if G else 0,
        "edges": G.number_of_edges() if G else 0,
        "algorithms": ["A* Search", "Bidirectional A*", "Bidirectional BFS", "Bidirectional Dijkstra", "Dijkstra"],
        "sample_nodes": sample_nodes
    }), 200


@api_bp.route("/nodes", methods=["GET"])
def list_nodes():
    if not node_database:
        return jsonify({"status": "ok", "nodes": []}), 200

    nodes = [
        {
            "id": nid,
            "name": data.get("name", f"Node {nid}"),
            "lat": data.get("lat", 0.0),
            "lon": data.get("lon", 0.0),
            "mode": data.get("mode", "Walk"),
        }
        for nid, data in node_database.items()
    ]
    return jsonify({"status": "ok", "nodes": nodes}), 200