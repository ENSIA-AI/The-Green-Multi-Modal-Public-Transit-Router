import { motion } from "framer-motion";
import { useRouteContext } from "../../context/RouteContext";

const ALGORITHMS = [
  {
    id: "astar",
    label: "A*",
    fullLabel: "A* Search",
    icon: "⚡",
    color: "blue",
    tooltip: "Uses a heuristic to explore smarter — fast and optimal"
  },
  {
    id: "bidir_astar",
    label: "Bi-A*",
    fullLabel: "Bidirectional A*",
    icon: "↔",
    color: "purple",
    tooltip: "Two A* searches from both ends — typically fewer expansions"
  },
  {
    id: "bidir_bfs",
    label: "Bi-BFS",
    fullLabel: "Bidirectional BFS",
    icon: "↔",
    color: "purple",
    tooltip: "Two BFS frontiers from both ends — unweighted shortest path in edges"
  },
  {
    id: "bidir_dijkstra",
    label: "Bi-Dij",
    fullLabel: "Bidirectional Dijkstra",
    icon: "↔",
    color: "purple",
    tooltip: "Two Dijkstra searches from both ends — weighted optimal path"
  },
  {
    id: "dijkstra",
    label: "Dijkstra",
    fullLabel: "Dijkstra's",
    icon: "◎",
    color: "amber",
    tooltip: "Classic shortest path algorithm — guarantees optimal solution"
  }
];

export const AlgorithmSelector = () => {
  const { algorithm, setAlgorithm } = useRouteContext();

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
        Search Algorithm
      </span>
      <div className="flex gap-2">
        {ALGORITHMS.map((algo) => {
          const isActive = algorithm === algo.id;
          return (
            <motion.button
              key={algo.id}
              onClick={() => setAlgorithm(algo.id)}
              whileHover={prefersReducedMotion ? {} : { scale: 1.03 }}
              whileTap={prefersReducedMotion ? {} : { scale: 0.97 }}
              title={algo.tooltip}
              className={`
                relative flex-1 flex items-center justify-center gap-1
                py-2 px-2 rounded-xl text-xs font-medium
                border transition-all duration-200
                ${isActive && algo.color === "blue"
                  ? "bg-blue-500/20 border-blue-500 text-blue-300"
                  : isActive && algo.color === "purple"
                  ? "bg-purple-500/20 border-purple-500 text-purple-300"
                  : isActive && algo.color === "amber"
                  ? "bg-amber-500/20 border-amber-500 text-amber-300"
                  : "bg-slate-800/50 border-slate-700 text-slate-400 hover:border-slate-500"
                }
              `}
            >
              <span>{algo.icon}</span>
              <span className="hidden lg:inline">{algo.label}</span>
              {isActive && !prefersReducedMotion && (
                <motion.div
                  layoutId="algo-pill"
                  className={`
                    absolute inset-0 rounded-xl -z-10 opacity-10
                    ${algo.color === "blue" ? "bg-blue-500" : algo.color === "purple" ? "bg-purple-500" : "bg-amber-500"}
                  `}
                />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};