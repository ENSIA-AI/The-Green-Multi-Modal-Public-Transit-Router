import requests
import json
try:
    r = requests.get("http://127.0.0.1:5000/api/nodes", timeout=5)
    print(f"API Nodes Status: {r.status_code}")
    nodes = r.json().get("nodes", [])
    print(f"Nodes found: {len(nodes)}")
    if nodes:
        s = nodes[0]["id"]
        e = nodes[1]["id"]
        print(f"Testing path {s} -> {e}")
        r2 = requests.post("http://127.0.0.1:5000/api/route", json={"start":s, "end":e}, timeout=5)
        print(f"Route Status: {r2.status_code}")
        print(json.dumps(r2.json(), indent=2))
except Exception as ex:
    print(f"Connection failed: {ex}")