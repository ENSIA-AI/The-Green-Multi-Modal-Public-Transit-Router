"""Physical plausibility filters for walk edges."""
WALK_THRESHOLD_M = 300.0
UNDERGROUND_MODES = {"Train"}


def is_underground(node_data):
    mode = node_data.get("mode", "")
    return mode in UNDERGROUND_MODES or node_data.get("underground", False)


def road_plausible(node_database, uid, vid, distance_km):
    u = node_database.get(uid, {})
    v = node_database.get(uid, {})
    if is_underground(u) or is_underground(v):
        return False
    return distance_km <= WALK_THRESHOLD_M / 1000.0