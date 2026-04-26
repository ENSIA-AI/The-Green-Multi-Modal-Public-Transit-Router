from collections import deque, defaultdict
from .routers import BaseRouter, _edge_cost


class BidirectionalBFSRouter(BaseRouter):
    """
    Bidirectional BFS on a weighted directed multigraph.
    Runs two simultaneous BFS frontiers from start and goal,
    meeting in the middle. Dramatically reduces search space
    compared to unidirectional search.
    No heuristic — explores level by level from both ends.
    """

    def find_path(self, start: int, end: int, weights: dict) -> dict | None:
        if start not in self.graph or end not in self.graph:
            return None

        if start == end:
            return {
                "nodes": [start],
                "edges": [],
                "nodes_expanded": 0,
                "meeting_node": start,
                "algorithm": "Bidirectional BFS"
            }

        w_time = float(weights.get("time", 1.0))
        w_price = float(weights.get("price", 0.0))
        w_co2 = float(weights.get("co2", 0.0))

        queue_fwd = deque([start])
        visited_fwd = {start: None}
        edge_fwd = {}

        queue_bwd = deque([end])
        visited_bwd = {end: None}
        edge_bwd = {}

        nodes_expanded = 0
        meeting_node = None

        while queue_fwd and queue_bwd:
            if queue_fwd:
                current = queue_fwd.popleft()
                nodes_expanded += 1

                for _, neighbor, key, data in self.graph.out_edges(current, keys=True, data=True):
                    if neighbor not in visited_fwd:
                        visited_fwd[neighbor] = current
                        edge_fwd[neighbor] = dict(data)
                        queue_fwd.append(neighbor)
                        if neighbor in visited_bwd:
                            meeting_node = neighbor
                            break
                if meeting_node:
                    break

            if queue_bwd:
                current = queue_bwd.popleft()
                nodes_expanded += 1

                for predecessor, _, key, data in self.graph.in_edges(current, keys=True, data=True):
                    if predecessor not in visited_bwd:
                        visited_bwd[predecessor] = current
                        keys_list = list(self.graph[predecessor][current].keys())
                        if keys_list:
                            first_key = keys_list[0]
                            edge_bwd[predecessor] = dict(self.graph[predecessor][current][first_key])
                        else:
                            edge_bwd[predecessor] = dict(data)
                        queue_bwd.append(predecessor)
                        if predecessor in visited_fwd:
                            meeting_node = predecessor
                            break
                if meeting_node:
                    break

        if meeting_node is None:
            return None

        fwd_nodes = []
        curr = meeting_node
        while curr is not None:
            fwd_nodes.append(curr)
            curr = visited_fwd[curr]
        fwd_nodes.reverse()

        bwd_nodes = []
        curr = visited_bwd.get(meeting_node)
        while curr is not None:
            bwd_nodes.append(curr)
            curr = visited_bwd.get(curr)

        full_nodes = fwd_nodes + bwd_nodes

        full_edges = []
        for i in range(1, len(fwd_nodes)):
            u = fwd_nodes[i - 1]
            v = fwd_nodes[i]
            full_edges.append((u, v, edge_fwd[v]))

        for i in range(len(bwd_nodes)):
            if i == 0:
                u = meeting_node
            else:
                u = bwd_nodes[i - 1]
            v = bwd_nodes[i]
            if u in edge_bwd:
                full_edges.append((u, v, edge_bwd[u]))

        return {
            "nodes": full_nodes,
            "edges": full_edges,
            "nodes_expanded": nodes_expanded,
            "meeting_node": meeting_node,
            "algorithm": "Bidirectional BFS"
        }