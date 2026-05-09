import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useRouteContext } from "../context/RouteContext";
import { WeightSliders } from "../components/Controls/WeightSliders";
import { Loader } from "../components/Common/Loader";
import { fetchNodes, fetchHeuristicBenchmark } from "../api/routingApi";

const DOC_PATH = "docs/heuristic-alt-haversine.md";

export default function HeuristicBenchmark() {
  const { startNode, setStartNode, endNode, setEndNode, weights } = useRouteContext();
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetchNodes();
      if (!cancelled && res.data?.nodes?.length) {
        setNodes(res.data.nodes);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const nodeIdSet = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const startValid = startNode != null && nodeIdSet.has(startNode);
  const endValid = endNode != null && nodeIdSet.has(endNode);

  const run = useCallback(async () => {
    if (!startNode || !endNode) {
      setError("Select both start and destination.");
      return;
    }
    if (!startValid || !endValid) {
      setError("Selected nodes are not valid for the current graph.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    const res = await fetchHeuristicBenchmark({
      start: startNode,
      end: endNode,
      weights,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setResult(res.data);
  }, [startNode, endNode, weights, startValid, endValid]);

  const geo = result?.haversine_only;
  const alt = result?.alt_and_haversine;
  const maxNodes = Math.max(geo?.nodes_expanded ?? 0, alt?.nodes_expanded ?? 0, 1);
  const maxMs = Math.max(geo?.elapsed_ms ?? 0, alt?.elapsed_ms ?? 0, 1e-6);

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <div className="border-b border-slate-700/60 bg-slate-950/80 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">A* heuristic comparison</h1>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Same walk policy and weights as production A*: <strong className="text-slate-300">haversine-only</strong>{" "}
              vs <strong className="text-emerald-300">ALT + haversine</strong>. Optimal path cost should match;
              ALT typically expands fewer nodes.
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              Theory and proofs:{" "}
              <code className="text-emerald-400/90 bg-slate-800 px-1 rounded">{DOC_PATH}</code> (project root).
            </p>
          </div>
          <div className="flex flex-col gap-1 text-xs shrink-0">
            <Link to="/router" className="text-green-400 hover:text-green-300">
              ← Router
            </Link>
            <Link to="/analytics" className="text-slate-400 hover:text-slate-300">
              Algorithm analytics →
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Start</label>
            <select
              value={startNode ?? ""}
              onChange={(e) => setStartNode(e.target.value ? parseInt(e.target.value, 10) : null)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white text-sm focus:outline-none focus:border-green-500"
            >
              <option value="">Select start</option>
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name} ({node.mode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Destination</label>
            <select
              value={endNode ?? ""}
              onChange={(e) => setEndNode(e.target.value ? parseInt(e.target.value, 10) : null)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-white text-sm focus:outline-none focus:border-red-500"
            >
              <option value="">Select destination</option>
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name} ({node.mode})
                </option>
              ))}
            </select>
          </div>
        </div>

        <WeightSliders />

        <button
          type="button"
          onClick={run}
          disabled={loading || !startNode || !endNode || !startValid || !endValid}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-900/30"
        >
          {loading ? "Running both heuristics…" : "Run comparison"}
        </button>

        {loading && <Loader message="Benchmarking A* (haversine-only vs ALT+haversine)…" />}

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">{error}</div>
        )}

        {result?.status === "success" && geo && alt && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`px-2 py-1 rounded-lg border ${
                  result.costs_match
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                    : "bg-amber-500/15 border-amber-500/40 text-amber-200"
                }`}
              >
                Weighted path cost match: {result.costs_match ? "yes" : "no (check tolerance)"}
              </span>
              {typeof result.landmark_count === "number" && (
                <span className="text-slate-500">Landmarks precomputed: {result.landmark_count}</span>
              )}
              {typeof result.nodes_expanded_reduction_percent === "number" && (
                <span className="text-slate-400">
                  Fewer node expansions (ALT vs geo): {result.nodes_expanded_reduction_percent}%
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {[
                {
                  key: "geo",
                  title: "Haversine only",
                  sub: "landmark_dists = null",
                  row: geo,
                  bar: "#64748b",
                },
                {
                  key: "alt",
                  title: "ALT + haversine",
                  sub: "precomputed landmarks",
                  row: alt,
                  bar: "#10b981",
                },
              ].map((col) => (
                <motion.div
                  key={col.key}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-slate-700 bg-slate-800/40 p-4 space-y-3"
                >
                  <div>
                    <h2 className="text-sm font-semibold text-white">{col.title}</h2>
                    <p className="text-[11px] text-slate-500 font-mono">{col.sub}</p>
                  </div>
                  <dl className="text-xs space-y-2 text-slate-300">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Nodes expanded</dt>
                      <dd className="font-mono text-white">{col.row.nodes_expanded}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">State expansions</dt>
                      <dd className="font-mono">{col.row.state_expansions}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Wall time (ms)</dt>
                      <dd className="font-mono">{col.row.elapsed_ms}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Weighted path cost</dt>
                      <dd className="font-mono text-emerald-300/90">{col.row.weighted_path_cost}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Path nodes</dt>
                      <dd className="font-mono">{col.row.path_node_count}</dd>
                    </div>
                    {col.row.walk_cap_relaxed && (
                      <p className="text-amber-400 text-[11px]">Walk cap relaxed after first attempt</p>
                    )}
                  </dl>
                  <div className="space-y-1">
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide">Nodes expanded</div>
                    <div className="h-2 rounded-full bg-slate-700 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: col.bar }}
                        initial={{ width: 0 }}
                        animate={{ width: `${(col.row.nodes_expanded / maxNodes) * 100}%` }}
                        transition={{ duration: 0.45 }}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide">Runtime (ms)</div>
                    <div className="h-2 rounded-full bg-slate-700 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full opacity-80"
                        style={{ backgroundColor: col.bar }}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (col.row.elapsed_ms / maxMs) * 100)}%` }}
                        transition={{ duration: 0.45 }}
                      />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
