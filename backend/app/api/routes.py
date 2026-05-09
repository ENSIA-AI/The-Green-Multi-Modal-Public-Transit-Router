from flask import Blueprint, request, jsonify
from app.algorithms.routers import AStarRouter, route_to_json, DijkstraRouter
from app.algorithms.bidirectional import BidirectionalRouter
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
    w_t = float(raw_w.get("time", 0.33))
    w_p = float(raw_w.get("price", 0.33))
    w_c = float(raw_w.get("co2", 0.34))
    total = w_t + w_p + w_c
    if total > 0:
        w_t /= total; w_p /= total; w_c /= total
    else:
        w_t, w_p, w_c = 0.33, 0.33, 0.34
    weights = {"time": w_t, "price": w_p, "co2": w_c}
    if G and start not in G: return None, None, None, f"Start node {start} not found"
    if G and end not in G: return None, None, None, f"End node {end} not found"
    return start, end, weights, None

def build_route_response(result, algorithm_name):
    if not result: return {"status": "error", "message": "No path found."}
    resp = route_to_json(result, node_database)
    if resp.get("status") == "error": return resp
    
    # metrics for frontend
    total_price = float(resp.get("total_price", 0))
    subtotal = round(total_price * 0.85, 2)
    tax = round(total_price - subtotal, 2)
    
    resp["metrics"] = {
        "total_time_min": round(float(resp.get("total_time",0)), 2),
        "total_price_dzd": total_price,
        "total_co2_kg": round(float(resp.get("total_co2",0)), 2),
        "total_distance_km": round(float(resp.get("total_distance",0)), 3)
    }

    resp["price_breakdown"] = {
        "segments": [{ "from": u, "to": v, "mode": d.get("mode","Walk"), "geometry": d.get("geometry") } for u, v, d in result.get("edges", [])],
        "total": total_price, "subtotal": subtotal, "tax": tax
    }
    resp["route_steps"] = resp.get("steps", [])
    resp["meta"] = {
        "algorithm": algorithm_name,
        "nodes_expanded": result.get("nodes_expanded", 0),
        "weights_used": result.get("weights", {})
    }
    return resp

@api_bp.route("/route", methods=["POST"])
def astar_route():
    s, e, w, err = parse_route_request()
    if err: return jsonify({"status": "error", "message": err}), 400
    try:
        router = AStarRouter(graph=G, node_database=node_database)
        result = router.find_path(s, e, w)
        if not result: return jsonify({"status":"error","message":"No path found"}), 404
        result["weights"] = w
        return jsonify(build_route_response(result, "A* Search")), 200
    except Exception as ex: return jsonify({"status":"error","message":str(ex)}), 500

@api_bp.route("/route/dijkstra", methods=["POST"])
def dijkstra_route():
    s, e, w, err = parse_route_request()
    if err: return jsonify({"status": "error", "message": err}), 400
    try:
        router = DijkstraRouter(graph=G, node_database=node_database)
        result = router.find_path(s, e, w)
        if not result: return jsonify({"status":"error","message":"No path found"}), 404
        result["weights"] = w
        return jsonify(build_route_response(result, "Dijkstra")), 200
    except Exception as ex: return jsonify({"status":"error","message":str(ex)}), 500

@api_bp.route("/route/bidirectional", methods=["POST"])
def bidirectional_route():
    s, e, w, err = parse_route_request()
    if err: return jsonify({"status": "error", "message": err}), 400
    try:
        router = BidirectionalRouter(graph=G, node_database=node_database)
        result = router.find_path(s, e, w)
        if not result: return jsonify({"status":"error","message":"No path found"}), 404
        result["weights"] = w
        return jsonify(build_route_response(result, "Bidirectional Dijkstra")), 200
    except Exception as ex: return jsonify({"status":"error","message":str(ex)}), 500

@api_bp.route("/nodes", methods=["GET"])
def get_nodes():
    if not node_database: return jsonify({"status": "error", "message": "Nodes not loaded"}), 500
    return jsonify({"status": "success", "nodes": [{"id": nid, "name": d.get("name"), "lat": d.get("lat"), "lon": d.get("lon"), "mode": d.get("mode")} for nid, d in node_database.items()]}), 200