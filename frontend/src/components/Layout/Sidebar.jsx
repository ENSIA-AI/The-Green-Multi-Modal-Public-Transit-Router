import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouteContext } from "../../context/RouteContext";
import { AlgorithmSelector } from "../Controls/AlgorithmSelector";
import { WeightSliders } from "../Controls/WeightSliders";
import { SearchPanel } from "../Controls/SearchPanel";
import { Loader } from "../Common/Loader";
import { ErrorBox } from "../Common/ErrorBox";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ALGORITHM_INFO = {
  astar: { name: "A* Search", icon: "⚡", color: "blue" },
  bidir_astar: { name: "Bidirectional A*", icon: "↔", color: "purple" },
  bidir_bfs: { name: "Bidirectional BFS", icon: "↔", color: "purple" },
  bidir_dijkstra: { name: "Bidirectional Dijkstra", icon: "↔", color: "purple" },
  dijkstra: { name: "Dijkstra", icon: "◎", color: "amber" },
};

export const Sidebar = () => {
  const {
    route,
    loading,
    error,
    astarMeta,
    biMeta,
    dijkstraMeta,
    algorithm,
    testAllAlgorithms
  } = useRouteContext();
  const [collapsed, setCollapsed] = useState(false);

  const getMeta = () => {
    if (testAllAlgorithms) return null;
    if (algorithm === "astar") return astarMeta;
    if (algorithm === "bidir_astar" || algorithm === "bidir_bfs" || algorithm === "bidir_dijkstra") return biMeta;
    if (algorithm === "dijkstra") return dijkstraMeta;
    return null;
  };

  const meta = getMeta();
  const walkedKm =
    route && route.length
      ? route.reduce((acc, step) => {
          if (step?.mode !== "Walk") return acc;
          const d = Number(step?.distance_km || 0);
          return acc + (Number.isFinite(d) ? d : 0);
        }, 0)
      : 0;

  return (
    <aside
      className={`
        sidebar h-full flex flex-col
        transition-all duration-300 ease-in-out
        ${collapsed ? "w-16" : "w-96"}
        bg-slate-900/95 backdrop-blur-sm
      `}
      role="complementary"
      aria-label="Route controls sidebar"
    >
      <div className="p-4 border-b border-slate-700/50 flex items-center justify-between">
        <h1 className={`text-xl font-bold text-white ${collapsed ? "hidden" : "block"}`}>
          Green Transit
        </h1>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-white transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-green-500/50"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? "→" : "←"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              className="space-y-4"
            >
              <AlgorithmSelector />
              <WeightSliders />
              <SearchPanel />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="border-t border-slate-700/50 p-4">
        {loading && <Loader message="Finding your route..." />}
        
        {error && <ErrorBox message={error} />}

        {route && route.length > 0 && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.3 }}
            className="space-y-3"
          >
            {meta && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                className={`
                  flex items-center gap-3 p-3 rounded-xl border
                  ${algorithm === "astar" ? "bg-blue-500/10 border-blue-500/30"
                    : algorithm === "bidirectional" ? "bg-purple-500/10 border-purple-500/30"
                    : "bg-amber-500/10 border-amber-500/30"
                  }
                `}
              >
                <span className="text-lg">
                  {ALGORITHM_INFO[algorithm]?.icon || "•"}
                </span>
                <div>
                  <div className="text-sm font-medium text-white">
                    {meta?.algorithm || ALGORITHM_INFO[algorithm]?.name || "Searching"}
                  </div>
                  <div className="text-xs text-slate-400">
                    {meta?.nodes_expanded || 0} nodes explored
                  </div>
                  {meta?.walk_cap_relaxed && (
                    <div className="text-xs text-amber-400 mt-0.5">
                      ⚠ Walk cap ({meta?.walk_cap_km ?? 1} km) was exceeded as fallback
                    </div>
                  )}
                  {meta?.meeting_name && (
                    <div className="text-xs text-purple-400 mt-0.5">
                      📍 Met at: {meta.meeting_name}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {testAllAlgorithms && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 p-3 rounded-xl border bg-gradient-to-r from-green-500/10 to-blue-500/10 border-green-500/30"
              >
                <span className="text-lg">🔬</span>
                <div>
                  <div className="text-sm font-medium text-white">Testing All Algorithms</div>
                  <div className="text-xs text-slate-400">
                    A*: {astarMeta?.nodes_expanded || 0} | Bi: {biMeta?.nodes_expanded || 0} | Dijkstra: {dijkstraMeta?.nodes_expanded || 0}
                  </div>
                </div>
              </motion.div>
            )}

            <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700">
              <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
                Route Summary
              </div>
              <div className="text-xs text-slate-300 mb-3">
                Walked: <span className="font-semibold text-white">{walkedKm.toFixed(2)} km</span>
              </div>
              <div className="space-y-2">
                {route.slice(0, 5).map((step, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: prefersReducedMotion ? 0 : idx * 0.05 }}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-700/30 transition-colors cursor-pointer"
                    role="listitem"
                  >
                    <div className={`
                      w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold
                      transition-transform hover:scale-110
                      ${step.mode === "Walk" ? "bg-slate-600 text-slate-300" : ""}
                      ${step.mode === "Bus" ? "bg-amber-500/20 text-amber-400" : ""}
                      ${step.mode === "Tram" ? "bg-emerald-500/20 text-emerald-400" : ""}
                      ${step.mode === "Train" ? "bg-blue-500/20 text-blue-400" : ""}
                    `}>
                      {step.mode === "Walk" ? "🚶" : step.mode === "Bus" ? "🚌" : step.mode === "Tram" ? "🚊" : step.mode === "Train" ? "🚇" : "•"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">
                        {step.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {step.mode}
                      </div>
                    </div>
                  </motion.div>
                ))}
                {route.length > 5 && (
                  <div className="text-xs text-slate-500 text-center py-2">
                    + {route.length - 5} more stops
                  </div>
                )}
              </div>
            </div>

            

            {(!route || route.length === 0) && !loading && (
              <motion.div
                animate={{ scale: prefersReducedMotion ? 1 : [1, 1.02, 1] }}
                transition={{ duration: prefersReducedMotion ? 0 : 3, repeat: Infinity, ease: "easeInOut" }}
                className="flex flex-col items-center gap-4 py-12 text-center"
              >
                <svg width="80" height="80" viewBox="0 0 80 80" fill="none" aria-hidden="true">
                  <rect x="10" y="40" width="18" height="30" rx="2" fill="#1E3A5F" stroke="#3B82F6" strokeWidth="1.5" />
                  <rect x="14" y="44" width="4" height="5" rx="1" fill="#60A5FA" />
                  <rect x="20" y="44" width="4" height="5" rx="1" fill="#60A5FA" />
                  <rect x="34" y="28" width="22" height="42" rx="2" fill="#1E3A5F" stroke="#3B82F6" strokeWidth="1.5" />
                  <rect x="38" y="32" width="4" height="5" rx="1" fill="#60A5FA" />
                  <rect x="46" y="32" width="4" height="5" rx="1" fill="#60A5FA" />
                  <rect x="38" y="44" width="4" height="5" rx="1" fill="#60A5FA" />
                  <rect x="46" y="44" width="4" height="5" rx="1" fill="#60A5FA" />
                  <rect x="62" y="50" width="14" height="20" rx="2" fill="#1E3A5F" stroke="#3B82F6" strokeWidth="1.5" />
                  <line x1="0" y1="70" x2="80" y2="70" stroke="#334155" strokeWidth="2" />
                  <circle cx="40" cy="15" r="8" fill="none" stroke="#22C55E" strokeWidth="2" />
                  <line x1="40" y1="7" x2="40" y2="23" stroke="#22C55E" strokeWidth="1.5" />
                  <line x1="32" y1="15" x2="48" y2="15" stroke="#22C55E" strokeWidth="1.5" />
                </svg>
                <p className="text-sm text-slate-400 max-w-[200px]">
                  Select start and destination to find your route
                </p>
              </motion.div>
            )}
          </motion.div>
        )}
      </div>
    </aside>
  );
};