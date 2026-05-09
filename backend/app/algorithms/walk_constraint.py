"""Walk constraint helpers for the 1,000m total walk limit."""
WALK_LIMIT_M = 1000.0
EPSILON = 1e-6


def exceeds_walk_limit(cumulative_walk_m):
    return cumulative_walk_m > WALK_LIMIT_M + EPSILON


def get_walk_metres(edge_data):
    if edge_data.get("mode", "") == "walk":
        return float(edge_data.get("distance_km", 0.0)) * 1000.0
    return 0.0 