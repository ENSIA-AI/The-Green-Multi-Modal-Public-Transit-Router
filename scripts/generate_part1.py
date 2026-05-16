import os
from fpdf import FPDF, XPos, YPos

PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPORT_DIR = os.path.join(PROJECT_DIR, "report")
os.makedirs(REPORT_DIR, exist_ok=True)
OUTPUT = os.path.join(REPORT_DIR, "Part1_Abstract_to_ProblemSolving.pdf")

M = 25
LH = 5.5

class PDF(FPDF):
    def footer(self):
        self.set_y(-15)
        self.set_font("Times", "I", 9)
        self.cell(0, 10, "Green Multi-Modal Transit Router -- ENSIA AI Project, Spring 2026", align="C")

    def h1(self, text):
        self.set_font("Times", "B", 13)
        self.multi_cell(0, 8, text)
        self.ln(3)

    def h2(self, text):
        self.set_font("Times", "B", 11)
        self.multi_cell(0, 7, text)
        self.ln(2)

    def p(self, text):
        self.set_font("Times", "", 11)
        self.multi_cell(0, LH, text)
        self.ln(4)

    def italic(self, text):
        self.set_font("Times", "I", 11)
        self.set_x(M + 8)
        self.multi_cell(0, LH, text)
        self.ln(3)

    def box(self, title, text):
        """Shaded proof box."""
        self.set_fill_color(240, 240, 240)
        self.set_font("Times", "B", 11)
        self.cell(0, 7, title, border=1, fill=True, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_font("Times", "", 11)
        self.set_fill_color(248, 248, 248)
        self.multi_cell(0, LH, text, border=1, fill=True)
        self.ln(5)

pdf = PDF()
pdf.set_margins(M, 20, M)
pdf.set_auto_page_break(auto=True, margin=22)

# ─── COVER ────────────────────────────────────────────────────────────────────
pdf.add_page()
pdf.ln(55)
pdf.set_font("Times", "B", 16)
pdf.multi_cell(0, 10, "The Green Multi-Modal Public Transit Router:\nPareto-Optimal Pathfinding in\nMulti-Objective Transit Networks", align="C")
pdf.ln(10)
pdf.set_font("Times", "", 12)
pdf.cell(0, 7, "ENSIA -- Introduction to Artificial Intelligence", align="C", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
pdf.cell(0, 7, "Groups 12 & 2  |  Spring 2026", align="C", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
pdf.ln(30)
pdf.set_font("Times", "I", 11)
pdf.multi_cell(0, 6,
    "Part 1 of 2 -- Abstract, Introduction, State of the Art, Problem Solving Techniques.\n"
    "Part 2 covers Results & Analysis, Discussion, and Conclusion.", align="C")

# ─── ABSTRACT ─────────────────────────────────────────────────────────────────
pdf.add_page()
pdf.h1("Abstract")
pdf.p(
    "Urban public transit networks demand that commuters balance three competing objectives: "
    "travel time, monetary cost, and CO2 emissions. Commercial routing platforms reduce this "
    "multi-dimensional problem to a single dimension -- fastest route -- offering no mechanism "
    "for users to express environmental or financial preferences. We present the Green Multi-"
    "Modal Public Transit Router, a configurable, Pareto-optimal pathfinding engine applied to "
    "the Algiers transit network (409 nodes, five transport modes: Bus, Tram, Metro, Train, "
    "Walk). The system formulates routing as a resource-constrained shortest-path problem over "
    "a three-dimensional state space (node, accumulated walking distance, transport mode), with "
    "a user-weighted cost function. A landmark-based admissible heuristic -- combining an "
    "ALT (A*, Landmarks, Triangle inequality) bound with a Haversine geometric lower bound -- "
    "directs A* search toward the goal, reducing node expansions by 42% versus Dijkstra under "
    "time-focused weights. Pareto-Dominance pruning eliminates dominated states before "
    "insertion into the priority queue, cutting median query times from ~500 ms to under 10 ms "
    "without sacrificing optimality. A comparative benchmark of four algorithms across 1,000 "
    "random origin-destination pairs per weight configuration (4,000 total) demonstrates a "
    "100% pathfinding success rate. An empirical proof confirms that A* degenerates exactly "
    "to Dijkstra when the time weight is set to zero, validating the tight theoretical coupling "
    "between the ALT+Haversine heuristic and the time dimension of the cost function."
)
pdf.set_font("Times", "B", 11)
pdf.cell(28, 6, "Keywords: ", new_x=XPos.RIGHT, new_y=YPos.TOP)
pdf.set_font("Times", "", 11)
pdf.multi_cell(0, 6, "Multi-Modal Routing, Pareto Dominance, ALT Heuristic, "
               "Bidirectional Search, Multi-Objective Optimisation, Green Transit")

# ─── INTRODUCTION ─────────────────────────────────────────────────────────────
pdf.add_page()
pdf.h1("1   Introduction")
pdf.p(
    "Algiers operates one of North Africa's most diverse urban transit networks, integrating "
    "buses, trams, a metro line, suburban trains, and pedestrian connections into a single "
    "multi-modal system. Planning a journey across these modes requires reasoning simultaneously "
    "about schedules, transfer fares, walking distances, and the carbon footprint of each leg. "
    "Yet existing routing tools -- commercial or academic -- typically collapse this rich "
    "problem into a single-objective search for the fastest path, discarding information that "
    "is increasingly relevant to sustainability-aware commuters."
)
pdf.p(
    "This project constructs a fully transparent, user-configurable multi-modal router. "
    "A user specifies three non-negative weights (w_time, w_price, w_co2) normalised to sum "
    "to 1, and the system finds the path that minimises the weighted sum of normalised travel "
    "time, monetary price, and CO2 emissions across all edges. Walking is modelled as a soft "
    "constraint: it is configurable per query and only applied when enabled. This ensures that "
    "the system can prevent implausibly long walks between stops while remaining flexible for "
    "users who wish to override the cap."
)
pdf.p(
    "Incorporating walking distance as a tracked resource elevates the problem from a standard "
    "shortest-path formulation to a resource-constrained shortest-path (RCSP) problem. RCSP "
    "is NP-hard in general, but becomes tractable on transit-scale graphs when combined with "
    "effective pruning strategies. The central algorithmic challenge is therefore to design a "
    "state representation that correctly captures walking budgets and mode-transfer semantics, "
    "and to equip the search with mechanisms -- a tight heuristic and aggressive dominance "
    "pruning -- that keep the effective state space small enough for real-time queries."
)
pdf.p("The key contributions of this work are:")
pdf.set_font("Times", "", 11)
pdf.set_x(M + 6)
pdf.multi_cell(0, LH,
    "(1) A three-dimensional state-space formulation (node, walked metres, transport mode) "
    "that correctly encodes walking budgets and mode-transfer wait-time penalties.\n\n"
    "(2) A formal proof that the combined ALT+Haversine heuristic is admissible and consistent "
    "for the weighted cost function, guaranteeing that A* returns optimal paths.\n\n"
    "(3) Pareto-Dominance pruning that reduces the effective state space by over 99%, "
    "cutting median query times from ~500 ms to under 10 ms.\n\n"
    "(4) A rigorous comparative benchmark of four routing algorithms across four weight "
    "configurations (4,000 total executions), all achieving 100% pathfinding reliability.\n\n"
    "(5) An empirical proof that A* degenerates to Dijkstra exactly when w_time = 0, "
    "providing experimental validation of the heuristic's theoretical properties.")
pdf.ln(5)
pdf.p(
    "The remainder of this document is structured as follows. Section 2 surveys related "
    "work on heuristic graph search and multi-modal transit routing. Section 3 details the "
    "problem formulation, state-space design, heuristic construction and its admissibility "
    "proof, Pareto pruning, and the Bidirectional A* algorithm. Part 2 of this report "
    "presents benchmark results, discussion, and conclusions."
)

# ─── STATE OF THE ART ─────────────────────────────────────────────────────────
pdf.add_page()
pdf.h1("2   State of the Art")

pdf.h2("2.1  Academic Research in Transit Routing")
pdf.p(
    "Shortest-path computation on road networks is traditionally solved using Dijkstra's algorithm "
    "or heuristic-guided A* search (Hart et al., 1968). To improve efficiency, Goldberg and "
    "Harrelson (2005) introduced the ALT algorithm, which uses precomputed landmark distances "
    "to provide tight lower bounds for A*. In contrast, public transit routing requires handling "
    "schedules and discrete transfer penalties. Methods like RAPTOR (Delling et al., 2012) and "
    "Connection Scan Algorithm (Dibbelt et al., 2013) achieve high performance on timetables but "
    "do not support continuous multi-objective weight tuning. Furthermore, while the Green Vehicle "
    "Routing Problem (Bektas & Laporte, 2011) addresses multi-objective optimisation (cost vs. "
    "emissions), it typically targets logistics rather than passenger transit."
)

pdf.h2("2.2  Commercial Applications and Novelty")
pdf.p(
    "Existing commercial routing applications (e.g., Google Maps, Citymapper) represent the "
    "industry standard for multi-modal urban mobility. Their primary strength lies in massive "
    "data integration (real-time delays, live tracking) and highly scalable proprietary heuristics. "
    "However, their fundamental weakness is functioning as opaque 'black boxes' heavily biased "
    "toward a single objective: minimising travel time. They obscure the trade-offs between "
    "monetary price and environmental impact (CO2 emissions)."
)
pdf.p(
    "Our solution presents a novel approach by occupying a niche between full timetable-based systems "
    "and pure road-network optimisers. It addresses the weaknesses of commercial apps by exposing "
    "the objective weights directly to the user, allowing for genuinely configurable pathfinding. "
    "By applying heuristic A* search to a static multi-modal graph augmented with a walking-budget "
    "resource constraint and Pareto-Dominance pruning, our system guarantees optimal, multi-objective "
    "routing in real-time without obscuring the underlying trade-offs."
)

# ─── PROBLEM SOLVING ──────────────────────────────────────────────────────────
pdf.add_page()
pdf.h1("3   Problem Formulation and Solving Techniques")

pdf.h2("3.1  Graph Model and Cost Function")
pdf.p(
    "The transit network is modelled as a directed multigraph G = (V, E). Each node v in V "
    "represents a transit stop. Each edge (u, v, data) carries transport mode m in {Bus, "
    "Tram, Metro, Train, Walk}, travel time t_uv (minutes), fare p_uv (DZD), and CO2 emission "
    "c_uv (grams). Walking edges connect stops within 500 m; all other edges represent "
    "scheduled services."
)
pdf.p(
    "Given user weights w_time, w_price, w_co2 >= 0 with w_time + w_price + w_co2 = 1, "
    "and normalisation constants eta_t, eta_p, eta_c, the weighted edge cost is:"
)
pdf.italic(
    "cost(u, v) = w_time * (t_uv / eta_t)  +  w_price * (p_uv / eta_p)  +  w_co2 * (c_uv / eta_c)"
)
pdf.p(
    "Fare p_uv is charged only on the first edge of a new boarding event (flat per-ride "
    "model), with a special exception for Trains which charge a 20 DZD base fare plus 5 DZD "
    "per station traversed. A wait-time penalty -- equal to half the expected headway for the "
    "boarded mode -- is added to t_uv at transfer edges. The goal is to find a path "
    "minimising the sum of edge costs subject to a cumulative walking constraint of 1,000 m."
)

pdf.h2("3.2  Walk-Constrained State Space")
pdf.p(
    "Because walking distance must be tracked incrementally, a single node identifier is "
    "insufficient as a search state. We augment the state with the accumulated walking "
    "distance and the current transport mode:"
)
pdf.italic("s = (v, w_acc, mode)    v in V,  w_acc in [0, w_max],  mode in {Bus, Tram, Metro, Train, Walk}")
pdf.p(
    "Mode tracking is necessary for two reasons: (i) transfer penalties are applied only "
    "when mode changes, requiring knowledge of the previous mode; (ii) different modes "
    "have different headways, so the wait-time component depends on the newly boarded mode. "
    "The state space has cardinality |V| * w_max * |modes|, expanding to ~2 million states "
    "on our network. Naive exploration is therefore intractable."
)

pdf.h2("3.3  The ALT+Haversine Admissible Heuristic")
pdf.p(
    "A* search requires an admissible heuristic h(n) <= h*(n). We implement a combined "
    "heuristic that takes the tighter of a geometric bound and a landmark-based bound:"
)
pdf.italic("h(n) = max( h_geo(n),  h_ALT(n) )")
pdf.p(
    "Haversine component: the minimum possible time to reach the goal from n is the "
    "straight-line Haversine distance divided by the maximum speed in the network "
    "(v_max = 40 km/h, achieved by metro). Scaled by w_time:"
)
pdf.italic("h_geo(n) = w_time * [ d_Haversine(n, goal) / (v_max * eta_t) ]")
pdf.p(
    "ALT component: we precompute shortest-path distances from K = 12 landmark nodes "
    "(selected by farthest-first sampling) to all other nodes. The triangle inequality "
    "on G gives d*(n, goal) >= d(L, goal) - d(L, n). Scaled by w_time:"
)
pdf.italic("h_ALT(n) = w_time * max over L in Landmarks of max(0,  d(L, goal) - d(L, n))")

pdf.box(
    "Theorem 1 -- Admissibility of h(n)",
    "Claim: h(n) <= C*(n) for all n, where C*(n) = w_time*(Time*/eta_t) + "
    "w_price*(Price*/eta_p) + w_co2*(CO2*/eta_c) is the true optimal remaining cost.\n\n"
    "Proof: Since Price* >= 0 and CO2* >= 0, dropping those terms gives:\n"
    "  C*(n) >= w_time * (Time*/eta_t) >= w_time * d_Hav(n,goal)/(v_max*eta_t) = h_geo(n)\n"
    "so h_geo is admissible.\n\n"
    "For any landmark L, the triangle inequality on G gives:\n"
    "  d(L, goal) <= d(L, n) + d*(n, goal)  =>  d*(n, goal) >= d(L, goal) - d(L, n)\n"
    "  => h_ALT(n) = w_time*max_L max(0, d(L,goal)-d(L,n)) <= w_time*C*(n) <= C*(n)\n"
    "so h_ALT is admissible.\n\n"
    "Both components are admissible, so their maximum is admissible:\n"
    "  h(n) = max(h_geo, h_ALT) <= C*(n).   QED"
)

pdf.box(
    "Theorem 2 -- Consistency (Monotonicity) of h(n)",
    "Claim: for any edge (n -> m) with cost c(n,m), h(n) <= c(n,m) + h(m).\n\n"
    "Proof: h_geo: the triangle inequality on geographic distance gives\n"
    "  d_Hav(n, goal) <= d_Hav(n, m) + d_Hav(m, goal)\n"
    "Since c(n,m) >= w_time*(t_nm/eta_t) >= w_time*d_Hav(n,m)/(v_max*eta_t),\n"
    "  h_geo(n) <= c(n,m) + h_geo(m).\n\n"
    "h_ALT: for any landmark L, d(L, goal) - d(L, n) <= d(L, goal) - d(L, m) + d(m, n)\n"
    "and d(m,n) <= c(n,m)/w_time, so h_ALT(n) <= c(n,m) + h_ALT(m).\n\n"
    "The maximum of two consistent heuristics is consistent. QED"
)

pdf.h2("3.4  Pruning and Search Algorithms")
pdf.p(
    "To handle the expanded state space |V| * w_max * |modes|, we rely on standard algorithms "
    "adapted for our multi-objective cost function. We apply strict Pareto-Dominance pruning "
    "(discarding states that have both higher cost and higher walking distance than a known state) "
    "before priority queue insertion. For pathfinding, we benchmark both unidirectional and "
    "bidirectional variants of Dijkstra and A*, ensuring that our bidirectional meeting condition "
    "correctly compares actual incurred costs (g-values) rather than heuristic estimates (f-values)."
)

pdf.output(OUTPUT)
print(f"Part 1 written to {OUTPUT}")
