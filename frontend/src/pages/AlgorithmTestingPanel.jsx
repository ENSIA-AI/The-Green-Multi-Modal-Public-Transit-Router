import { motion } from "framer-motion";
import { useRouteContext } from "../context/RouteContext";
import { AlgorithmSelector } from "../components/Controls/AlgorithmSelector";
import { WeightSliders } from "../components/Controls/WeightSliders";
import { SearchPanel } from "../components/Controls/SearchPanel";
import { Loader } from "../components/Common/Loader";
import { ErrorBox } from "../components/Common/ErrorBox";

export const AlgorithmTestingPanel = () => {
  const { routeAstar, routeBi, loading, error, astarMeta, biMeta, bothResults, setBothResults, weights } = useRouteContext();
  
  const formatMetric = (value, suffix = "") => {
    const num = parseFloat(value);
    if (suffix === "time") return `${num.toFixed(1)} min`;
    if (suffix === "price") return `${num.toFixed(0)} DZD`;
    if (suffix === "co2") return `${num.toFixed(1)} g`;
    return num;
  };

  return (
    <aside className="sidebar h-full flex flex-col w-96">
      <div className="p-4 border-b border-slate-700/50 flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Algorithm Testing</h1>
        <label className="flex items-center gap-2 text-sm text-slate-400">
          <input 
            type="checkbox" 
            checked={bothResults}
            onChange={(e) => setBothResults(e.target.checked)}
            className="w-4 h-4 rounded bg-slate-700 border-slate-600"
          />
          Compare Both
        </label>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <AlgorithmSelector />
        <WeightSliders />
        <SearchPanel showLocationButton={true} />
      </div>

      <div className="border-t border-slate-700/50 p-4 space-y-3">
        {loading && <Loader message="Computing routes..." />}
        
        {error && <ErrorBox message={error} />}

        {bothResults && !loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            {astarMeta && biMeta && (
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700">
                <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
                  Performance Comparison
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
                    <div className="text-sm font-medium text-blue-400">A* Search</div>
                    <div className="text-lg font-bold text-white">{astarMeta.nodes_expanded}</div>
                    <div className="text-xs text-slate-400">nodes explored</div>
                  </div>
                  <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/30">
                    <div className="text-sm font-medium text-purple-400">Bidirectional</div>
                    <div className="text-lg font-bold text-white">{biMeta.nodes_expanded}</div>
                    <div className="text-xs text-slate-400">nodes explored</div>
                  </div>
                </div>
                <div className="mt-3 text-center text-sm text-green-400">
                  {astarMeta.nodes_expanded < biMeta.nodes_expanded 
                    ? `A* is ${Math.round((biMeta.nodes_expanded - astarMeta.nodes_expanded) / biMeta.nodes_expanded * 100)}% faster`
                    : `Bidirectional is ${Math.round((astarMeta.nodes_expanded - biMeta.nodes_expanded) / astarMeta.nodes_expanded * 100)}% faster`
                  }
                </div>
              </div>
            )}

            {routeAstar && routeBi && (
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700">
                <div className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Route Metrics</div>
                <div className="space-y-2">
                  {[
                    { label: "Time", key: "total_time_mins", suffix: "time" },
                    { label: "CO2", key: "total_co2_grams", suffix: "co2" },
                    { label: "Price", key: "total_price_dzd", suffix: "price" }
                  ].map(({ label, key, suffix }) => (
                    <div key={key} className="flex justify-between items-center">
                      <span className="text-sm text-slate-400">{label}</span>
                      <div className="flex gap-4">
                        <span className="text-sm text-blue-400">{formatMetric(routeAstar.metrics[key], suffix)}</span>
                        <span className="text-sm text-purple-400">{formatMetric(routeBi.metrics[key], suffix)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {!bothResults && !loading && !routeAstar && !routeBi && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-4 py-12 text-center"
          >
            <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
              <circle cx="40" cy="40" r="30" stroke="#3B82F6" strokeWidth="2" strokeDasharray="4 4" />
              <circle cx="40" cy="40" r="20" stroke="#A855F7" strokeWidth="2" />
              <circle cx="40" cy="40" r="10" fill="#3B82F6" />
            </svg>
            <div className="text-sm text-slate-400">
              Select "Compare Both" to run and compare both algorithms
            </div>
          </motion.div>
        )}
      </div>
    </aside>
  );
};