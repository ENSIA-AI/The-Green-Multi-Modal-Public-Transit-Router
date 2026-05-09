# Bidirectional BFS Algorithm

## Overview
The Bidirectional Breadth-First Search algorithm finds the shortest path by simultaneously expanding two BFS frontiers from both the start and goal nodes, meeting in the middle. This dramatically reduces the search space compared to unidirectional search.

## File Location
`backend/app/algorithms/bidirectional.py`

## Last Update
- **Date:** 2026-04-26 02:30:02
- **Commit:** 883e3d0 "create the backend that match a demo version of frontend for testing the algorithms + biderctional(BFS)"

## Algorithm Logic

### Core Concept
Instead of exploring from one direction, the algorithm:
1. Expands BFS from start node (forward)
2. Expands BFS from goal node (backward using in-edges)
3. Stops when the two frontiers meet
4. Reconstructs path through the meeting node

### Algorithm Steps
```
1. Initialize two queues and visited dictionaries:
   - queue_fwd = [start], visited_fwd = {start: None}
   - queue_bwd = [end], visited_bwd = {end: None}

2. While both queues are not empty:
   a. Expand forward frontier:
      - Pop from queue_fwd
      - For each out-neighbor:
        * If not visited: add to visited_fwd and queue
        * If found in visited_bwd: meeting node found!
   
   b. Expand backward frontier:
      - Pop from queue_bwd
      - For each in-neighbor (predecessor):
        * If not visited: add to visited_bwd and queue
        * If found in visited_fwd: meeting node found!

3. Reconstruct path through meeting node:
   - Forward path: start -> meeting_node (via visited_fwd)
   - Backward path: meeting_node -> end (via visited_bwd)
```

### Key Features
- **Unweighted:** All edges have equal cost (BFS)
- **Meeting Node:** First common node between frontiers
- **Bidirectional Search:** Reduces search space from O(b^d) to O(b^(d/2))
- **Breadth-First:** Level-by-level exploration

### Path Reconstruction
The path is reconstructed in two parts:
```python
# Forward nodes (from start to meeting)
fwd_nodes = []
curr = meeting_node
while curr is not None:
    fwd_nodes.append(curr)
    curr = visited_fwd[curr]
fwd_nodes.reverse()

# Backward nodes (from meeting to end)
bwd_nodes = []
curr = visited_bwd.get(meeting_node)
while curr is not None:
    bwd_nodes.append(curr)
    curr = visited_bwd.get(curr)

full_nodes = fwd_nodes + bwd_nodes
```

### Complexity
- **Time:** O(b^(d/2)) vs O(b^d) for unidirectional BFS
- **Space:** O(b^(d/2))

## Code Reference
`bidirectional.py:5-117`