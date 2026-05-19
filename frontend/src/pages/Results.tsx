import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Clock, DollarSign, Leaf, ArrowLeft, Navigation, MapPin,
  Bus, Train, Footprints, Car, CheckCircle, AlertTriangle, Sun, Moon, Database, BarChart2, X
} from "lucide-react";
import { useTheme } from "../hooks/use-theme";
import AlgiersMap from "../components/AlgiersMap";
import MetricCard from "../components/MetricCard";
import { GraphNode, RouteResult, RouteStep, MODE_COLORS, normalizeMode, getDisplayMode, mapBackendToFrontend } from "../lib/algiersGraph";
import { fetchRoute, ApiRouteRequest } from "../api/api";
import { toast } from "sonner";


declare global {
  interface Window { L: any; }
}

interface LocationState {
  startNode: GraphNode;
  endNode: GraphNode;
  result: RouteResult;
  timeWeight: number;
  costWeight: number;
  co2Weight: number;
  nodes?: GraphNode[];
  algorithm?: string;
  heuristic?: string;
  returnPath?: string;
  performanceData?: any;
}

function TransportIcon({ type }: { type: RouteStep["transport"] }) {
  const size = 14;
  const mode = normalizeMode(type) as string;
  if (mode === "bus") return <Bus size={size} />;
  if (mode === "tram" || mode === "metro" || mode === "train") return <Train size={size} />;
  if (mode === "taxi") return <Car size={size} />;
  return <Footprints size={size} />;
}

function transportColor(type: RouteStep["transport"]): string {
  const mode = normalizeMode(type);
  return (MODE_COLORS as any)[mode] || MODE_COLORS.default;
}

function transportLabel(type: RouteStep["transport"], line?: string): string {
  const mode = normalizeMode(type);
  if (mode === "bus") return `Bus ${line ?? ""}`;
  if (mode === "metro") return `Metro ${line ?? ""}`;
  if (mode === "train") return `Train ${line ?? ""}`;
  if (mode === "tram") return `Tram ${line ?? ""}`;
  if (mode === "walk") return "Walk";
  return String(type);
}

export default function Results() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [currentResult, setCurrentResult] = useState<RouteResult | null>(state?.result || null);
  const [currentPerformance, setCurrentPerformance] = useState<any>(state?.performanceData || null);
  const [selectedAlgo, setSelectedAlgo] = useState(state?.algorithm || "astar");
  const [selectedHeur, setSelectedHeur] = useState(state?.heuristic || "second");
  const [appliedAlgo, setAppliedAlgo] = useState(state?.algorithm || "astar");
  const [appliedHeur, setAppliedHeur] = useState(state?.heuristic || "second");

  const [localTimeWeight, setLocalTimeWeight] = useState(state?.timeWeight ?? 33);
  const [localCostWeight, setLocalCostWeight] = useState(state?.costWeight ?? 33);
  const [localCo2Weight, setLocalCo2Weight] = useState(state?.co2Weight ?? 34);
  const [appliedTimeWeight, setAppliedTimeWeight] = useState(state?.timeWeight ?? 33);
  const [appliedCostWeight, setAppliedCostWeight] = useState(state?.costWeight ?? 33);
  const [appliedCo2Weight, setAppliedCo2Weight] = useState(state?.co2Weight ?? 34);

  const [comparing, setComparing] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareResults, setCompareResults] = useState<{ algo: string, time: number | null, nodes: number | null, label: string }[]>([]);

  const handleCompareAlgorithms = async () => {
    if (!state?.startNode || !state?.endNode) return;
    setComparing(true);
    setShowCompareModal(true);
    setCompareResults([]);

    const algos = [
      { id: "astar", label: "A* Search", heuristic: "second" },
      { id: "dijkstra", label: "Dijkstra" },
      { id: "bidirectional_astar", label: "Bi-A*", heuristic: "second" },
      { id: "bidirectional_dijkstra", label: "Bi-Dijkstra" },
      { id: "bidirectional_bfs", label: "Bi-BFS" },
    ];

    const results = [];

    for (const algo of algos) {
      const payload: ApiRouteRequest = {
        start: state.startNode.id,
        end: state.endNode.id,
        weights: {
          time: appliedTimeWeight / 100,
          money: appliedCostWeight / 100,
          co2: appliedCo2Weight / 100
        },
        algorithm: algo.id,
        heuristic: algo.heuristic
      };

      try {
        const startTime = performance.now();
        const data = await fetchRoute(payload);
        const endTime = performance.now();
        const durationMs = Math.round(endTime - startTime);

        if (data.success && data.route) {
          results.push({
            algo: algo.id,
            label: algo.label,
            time: data.performance?.execution_time_ms ?? durationMs,
            nodes: data.performance?.expanded_nodes ?? null
          });
        } else {
          results.push({ algo: algo.id, label: algo.label, time: null, nodes: null });
        }
      } catch (e) {
        results.push({ algo: algo.id, label: algo.label, time: null, nodes: null });
      }
    }

    setCompareResults(results);
    setComparing(false);
  };

  const handleApplyChanges = async () => {
    if (!state?.startNode || !state?.endNode) return;
    setRecalculating(true);
    
    const payload: ApiRouteRequest = {
      start: state.startNode.id,
      end: state.endNode.id,
      weights: {
        time: localTimeWeight / 100,
        money: localCostWeight / 100,
        co2: localCo2Weight / 100
      },
      algorithm: selectedAlgo,
      heuristic: selectedAlgo === "astar" ? selectedHeur : undefined
    };

    const startTime = performance.now();
    try {
      const data = await fetchRoute(payload);
      const endTime = performance.now();
      const durationMs = Math.round(endTime - startTime);
      
      if (data.success === false) {
        toast.error(data.error || "No route found with this algorithm.");
        return;
      }
      if (!data.route) {
        toast.error("No route data returned.");
        return;
      }

      const newResult = mapBackendToFrontend(data.route);
      const newPerformance = data.performance ? {
        ...data.performance,
        isReal: true
      } : {
        algorithm: selectedAlgo,
        execution_time_ms: durationMs,
        expanded_nodes: null,
        isReal: false
      };

      setCurrentResult(newResult);
      setCurrentPerformance(newPerformance);
      setAppliedAlgo(selectedAlgo);
      setAppliedHeur(selectedHeur);
      setAppliedTimeWeight(localTimeWeight);
      setAppliedCostWeight(localCostWeight);
      setAppliedCo2Weight(localCo2Weight);
      
      // Reset animation
      setActiveStep(-1);
      setTimeout(() => {
        if (newResult.steps?.length) {
          let i = 0;
          const interval = setInterval(() => {
            setActiveStep(i);
            i++;
            if (i >= newResult.steps.length) clearInterval(interval);
          }, 350);
        }
      }, 100);
      
      toast.success("Route recalculated successfully");
      
    } catch (e) {
      toast.error("Error recalculating route");
      console.error(e);
    } finally {
      setRecalculating(false);
    }
  };

  useEffect(() => {
    console.log("Results page loaded, state:", state);
    if (state?.result?.segments) {
      console.log("segments debug:", state.result.segments.map(s => ({
        from: s.from,
        to: s.to,
        mode: s.mode,
        money: s.money,
        co2: s.co2,
        displayMode: getDisplayMode(s)
      })));
    }
    const timer = setTimeout(() => {
      setLoading(false);
      if (state?.result?.steps?.length) {
        let i = 0;
        const interval = setInterval(() => {
          setActiveStep(i);
          i++;
          if (i >= (state?.result?.steps?.length ?? 0)) clearInterval(interval);
        }, 350);
      }
    }, 2200);
    return () => clearTimeout(timer);
  }, []);

  if (!state || !currentResult) {
    return (
      <div
        data-cmp="Results"
        style={{
          minHeight: "100vh",
          background: "var(--background)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <AlertTriangle size={48} style={{ color: "var(--destructive)", margin: "0 auto 16px" }} />
          <p style={{ color: "var(--foreground)", fontSize: "18px", fontWeight: 600 }}>No route data found</p>
          <button
            onClick={() => navigate("/")}
            style={{
              marginTop: "16px",
              padding: "10px 24px",
              borderRadius: "0.75rem",
              background: "var(--primary)",
              border: "none",
              color: "var(--primary-foreground)",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const { startNode, endNode, nodes } = state;
  const result = currentResult;

  return (
    <div
      data-cmp="Results"
      className="min-h-screen lg:h-screen w-full bg-[var(--background)] flex flex-col overflow-y-auto lg:overflow-hidden"
    >
      {/* Header */}
      <header
        style={{
          height: "60px",
          background: "var(--card)",
          opacity: 0.98,
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 24px",
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1100,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            onClick={() => navigate(state?.returnPath || "/user", {
              state: {
                startNode: state?.startNode,
                endNode: state?.endNode,
                timeWeight: state?.timeWeight,
                costWeight: state?.costWeight,
                co2Weight: state?.co2Weight,
                nodes: state?.nodes,
                algorithm: state?.algorithm,
                heuristic: state?.heuristic
              }
            })}
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "50%",
              background: "var(--accent)",
              border: "1px solid var(--border)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--foreground)",
            }}
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="text-res-base font-bold text-[var(--neon)]">Route Results</div>
            <div className="text-[9px] sm:text-[10px] text-[var(--muted-foreground)] tracking-wide uppercase">
              Optimal Path Found
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", overflow: "hidden" }}>
          <div
            className="hidden min-[800px]:flex items-center gap-1.5 px-3 py-1.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-full max-w-[140px] sm:max-w-[280px] md:max-w-[400px] overflow-hidden"
          >
            <Navigation size={12} className="text-[var(--neon)] shrink-0" />
            <span className="text-[11px] sm:text-xs text-[var(--foreground)] truncate">
              {startNode.name}
            </span>
            <span className="text-[11px] text-[var(--muted-foreground)] shrink-0">→</span>
            <MapPin size={12} className="text-[#8b5cf6] shrink-0" />
            <span className="text-[11px] sm:text-xs text-[var(--foreground)] truncate">
              {endNode.name}
            </span>
          </div>
          {state.returnPath === "/admin" && (
            <button
              onClick={handleCompareAlgorithms}
              disabled={comparing}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                background: "var(--neon)",
                color: "white",
                border: "none",
                padding: "8px 14px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: comparing ? "not-allowed" : "pointer",
                opacity: comparing ? 0.7 : 1,
                boxShadow: "0 2px 8px rgba(0,212,200,0.2)",
              }}
            >
              <BarChart2 size={14} />
              <span className="hidden sm:inline">Compare Algorithms</span>
              <span className="sm:hidden">Compare</span>
            </button>
          )}
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              color: "var(--neon)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s ease",
            }}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Loading State */}
      {loading && (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "24px",
            padding: "40px",
            paddingTop: "100px", // Extra padding for fixed header
          }}
        >
          {/* Spinner */}
          <div style={{ position: "relative", width: "80px", height: "80px" }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                border: "3px solid var(--accent)",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                border: "3px solid transparent",
                borderTopColor: "var(--neon)",
                animation: "spin-ring 0.8s linear infinite",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: "12px",
                borderRadius: "50%",
                border: "2px solid transparent",
                borderTopColor: "#3b82f6",
                animation: "spin-ring 1.2s linear infinite reverse",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: "50%",
                transform: "translate(-50%, -50%)",
                width: "10px",
                height: "10px",
                borderRadius: "50%",
                background: "var(--neon)",
                boxShadow: "0 0 12px rgba(0,212,200,0.8)",
              }}
            />
          </div>
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: "20px", fontWeight: 700, color: "var(--foreground)", margin: "0 0 16px 0" }}>
              AI is optimizing your route...
            </p>
          </div>
        </div>
      )}

      {/* Results Content */}
      {!loading && (
        <div
          className="content-wrapper results-layout flex flex-col lg:flex-row flex-1 w-full mt-[60px] lg:h-[calc(100vh-60px)] lg:overflow-hidden"
        >
          {/* Left: Route Details */}
          <div
            className="w-full lg:w-[360px] xl:w-[380px] shrink-0 bg-[var(--surface)] border-r border-[var(--border)] overflow-y-auto p-4 flex flex-col gap-4"
          >
            {/* Metrics Row */}
            <div>
              <h3 className="text-[10px] font-bold text-[var(--muted-foreground)] tracking-wider uppercase mb-2">
                Route Metrics
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <MetricCard
                  icon={<Clock size={12} style={{ color: "var(--neon)" }} />}
                  label="Time"
                  value={String(result.totalTime)}
                  unit="min"
                  color="var(--neon)"
                  dimColor="var(--neon-dim)"
                />
                <MetricCard
                  icon={<DollarSign size={12} style={{ color: "#f59e0b" }} />}
                  label="Cost"
                  value={String(result.totalCost)}
                  unit="DZD"
                  color="#f59e0b"
                  dimColor="rgba(245,158,11,0.15)"
                />
                <MetricCard
                  icon={<Leaf size={12} style={{ color: "#10b981" }} />}
                  label="CO₂"
                  value={String(result.totalCO2)}
                  unit="g"
                  color="#10b981"
                  dimColor="rgba(16,185,129,0.15)"
                />
              </div>

              {/* Responsive Route Endpoint Summary (Only visible < 800px) */}
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 min-[800px]:hidden">
                <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 px-3 py-1.5 flex flex-col">
                  <div className="text-[9px] font-bold uppercase tracking-wide text-blue-500">
                    Start
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[var(--foreground)] truncate" title={startNode.name}>
                    {startNode.name}
                  </div>
                </div>

                <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 px-3 py-1.5 flex flex-col">
                  <div className="text-[9px] font-bold uppercase tracking-wide text-purple-500">
                    Arrival
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[var(--foreground)] truncate" title={endNode.name}>
                    {endNode.name}
                  </div>
                </div>
              </div>
            </div>

            {/* Summary bar */}
            <div
              style={{
                padding: "14px 16px",
                background: "rgba(0,212,200,0.06)",
                border: "1px solid rgba(0,212,200,0.15)",
                borderRadius: "1rem",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <CheckCircle size={18} style={{ color: "var(--neon)", flexShrink: 0 }} />
              <div>
                <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--foreground)", margin: 0 }}>
                  Optimal route found!
                </p>
                <p style={{ fontSize: "11px", color: "var(--muted-foreground)", margin: "2px 0 0 0" }}>
                  {result.steps.length} step{result.steps.length !== 1 ? "s" : ""} · {result.path.length} waypoints
                </p>
              </div>
            </div>

            {/* Weights Settings (Admin only) */}
            {state.returnPath === "/admin" && (
              <div>
                <h3 className="text-[10px] font-bold text-[var(--muted-foreground)] tracking-wider uppercase mb-3">
                  Weight Settings
                </h3>
                <div className="flex flex-col gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {[
                      { icon: <Clock size={12} />, label: "Time", value: localTimeWeight, key: "time" as const },
                      { icon: <DollarSign size={12} />, label: "Cost", value: localCostWeight, key: "cost" as const },
                      { icon: <Leaf size={12} />, label: "CO₂", value: localCo2Weight, key: "co2" as const },
                    ].map((s) => (
                      <div key={s.key} style={{ flex: 1, minWidth: "80px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px", marginBottom: "6px" }}>
                          <span style={{ color: "var(--neon)" }}>{s.icon}</span>
                          <span style={{ fontSize: "10px", fontWeight: 700, color: "var(--foreground)" }}>{s.label}</span>
                          <span style={{ fontSize: "10px", fontWeight: 700, color: "var(--neon)", marginLeft: "auto" }}>{Math.round(s.value)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={s.value}
                          onChange={(e) => {
                            const newVal = Number(e.target.value);
                            const others = [localTimeWeight, localCostWeight, localCo2Weight];
                            const idx = s.key === "time" ? 0 : s.key === "cost" ? 1 : 2;
                            const remaining = 100 - newVal;
                            const otherIdxs = [0, 1, 2].filter(i => i !== idx);
                            const otherTotal = others[otherIdxs[0]] + others[otherIdxs[1]];
                            const ratio0 = otherTotal > 0 ? others[otherIdxs[0]] / otherTotal : 0.5;
                            const ratio1 = otherTotal > 0 ? others[otherIdxs[1]] / otherTotal : 0.5;
                            const newVals = [localTimeWeight, localCostWeight, localCo2Weight];
                            newVals[idx] = newVal;
                            newVals[otherIdxs[0]] = remaining * ratio0;
                            newVals[otherIdxs[1]] = remaining * ratio1;
                            setLocalTimeWeight(newVals[0]);
                            setLocalCostWeight(newVals[1]);
                            setLocalCo2Weight(newVals[2]);
                          }}
                          style={{
                            width: "100%",
                            height: "4px",
                            appearance: "none",
                            background: `linear-gradient(to right, var(--neon) ${s.value}%, var(--border) ${s.value}%)`,
                            borderRadius: "2px",
                            outline: "none",
                            cursor: "pointer",
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={handleApplyChanges}
                    disabled={recalculating || (
                      selectedAlgo === appliedAlgo &&
                      (selectedAlgo !== "astar" || selectedHeur === appliedHeur) &&
                      localTimeWeight === appliedTimeWeight &&
                      localCostWeight === appliedCostWeight &&
                      localCo2Weight === appliedCo2Weight
                    )}
                    className="mt-2 w-full py-2 rounded-lg text-white text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    style={{ background: "var(--neon)" }}
                  >
                    {recalculating ? "Applying changes..." : "Apply Changes"}
                  </button>
                </div>
              </div>
            )}

            {/* Algorithm Selector (Admin only) */}
            {state.returnPath === "/admin" && (
              <div>
                <h3 className="text-[10px] font-bold text-[var(--muted-foreground)] tracking-wider uppercase mb-3">
                  Algorithm Settings
                </h3>
                <div className="flex flex-col gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                  <div className="flex items-center gap-2">
                    <Database size={14} className="text-[var(--neon)]" />
                    <select 
                      value={selectedAlgo} 
                      onChange={(e) => setSelectedAlgo(e.target.value)}
                      disabled={recalculating}
                      className="flex-1 bg-[var(--background)] border border-[var(--border)] rounded-md px-2 py-1.5 text-xs font-semibold text-[var(--foreground)] outline-none"
                    >
                      <option value="astar">A* Search</option>
                      <option value="dijkstra">Dijkstra</option>
                      <option value="bidirectional_astar">Bi-A*</option>
                      <option value="bidirectional_dijkstra">Bi-Dijkstra</option>
                      <option value="bidirectional_bfs">Bi-BFS</option>
                    </select>
                    {selectedAlgo === "astar" && (
                      <select 
                        value={selectedHeur} 
                        onChange={(e) => setSelectedHeur(e.target.value)}
                        disabled={recalculating}
                        className="bg-[var(--background)] border border-[var(--border)] rounded-md px-2 py-1.5 text-xs font-semibold text-[var(--foreground)] outline-none"
                      >
                        <option value="first">Max Haversine</option>
                        <option value="second">ALT</option>
                      </select>
                    )}
                  </div>
                  <button
                    onClick={handleApplyChanges}
                    disabled={recalculating || (
                      selectedAlgo === appliedAlgo &&
                      (selectedAlgo !== "astar" || selectedHeur === appliedHeur) &&
                      localTimeWeight === appliedTimeWeight &&
                      localCostWeight === appliedCostWeight &&
                      localCo2Weight === appliedCo2Weight
                    )}
                    className="mt-1 w-full py-2 rounded-lg text-white text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    style={{ background: "var(--neon)" }}
                  >
                    {recalculating ? "Applying changes..." : "Apply Algorithm"}
                  </button>
                </div>
              </div>
            )}

            {/* Algorithm Performance (Admin only) */}
            {state.returnPath === "/admin" && currentPerformance && (
              <div>
                <h3 className="text-[10px] font-bold text-[var(--muted-foreground)] tracking-wider uppercase mb-3">
                  Algorithm Performance
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 flex flex-col">
                    <div className="text-[9px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Algorithm</div>
                    <div className="mt-0.5 text-[12px] font-bold text-[var(--neon)]">
                      {currentPerformance.algorithm === "astar" ? "A* Search" :
                       currentPerformance.algorithm === "dijkstra" ? "Dijkstra" :
                       currentPerformance.algorithm ? currentPerformance.algorithm.replace(/_/g, " ").replace(/\b\w/g, (l: any) => l.toUpperCase()) : "Not available"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 flex flex-col">
                    <div className="text-[9px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Time Spent</div>
                    <div className="mt-0.5 text-[12px] font-bold text-[var(--foreground)]">
                      {currentPerformance.execution_time_ms != null ? `${currentPerformance.execution_time_ms.toFixed(2)} ms` : "Not available"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 flex flex-col">
                    <div className="text-[9px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Nodes Expanded</div>
                    <div className="mt-0.5 text-[12px] font-bold text-[var(--foreground)]">
                      {currentPerformance.expanded_nodes ?? "Not available"}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step-by-step */}
            <div>
              <h3 className="text-[10px] font-bold text-[var(--muted-foreground)] tracking-wider uppercase mb-3">
                Turn-by-Turn Directions
              </h3>

              <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                {result.steps.map((step, i) => {
                  const color = transportColor(step.transport);
                  const isVisible = i <= activeStep;
                  return (
                    <div
                      key={i}
                      ref={el => { stepRefs.current[i] = el; }}
                      style={{
                        opacity: isVisible ? 1 : 0,
                        transform: isVisible ? "translateX(0)" : "translateX(-12px)",
                        transition: "opacity 0.3s ease, transform 0.3s ease",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "12px",
                        paddingBottom: i < result.steps.length - 1 ? "0" : "0",
                      }}
                    >
                      {/* Timeline */}
                      <div className="flex flex-col items-center shrink-0">
                        <div
                          className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border"
                          style={{
                            background: `${color}18`,
                            border: `1.5px solid ${color}50`,
                            color: color,
                          }}
                        >
                          <TransportIcon type={step.transport} />
                        </div>
                        {i < result.steps.length - 1 && (
                          <div
                            className="w-px h-6 bg-linear-to-b"
                            style={{
                              background: `linear-gradient(to bottom, ${color}40, transparent)`,
                            }}
                          />
                        )}
                      </div>

                      {/* Content */}
                      <div
                        style={{
                          flex: 1,
                          paddingBottom: i < result.steps.length - 1 ? "16px" : "8px",
                        }}
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[12px] font-semibold text-[var(--foreground)] leading-tight">
                            {step.instruction}
                          </span>
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap"
                            style={{
                              background: `${color}18`,
                              border: `1px solid ${color}35`,
                              color: color,
                            }}
                          >
                            {transportLabel(step.transport, step.line)}
                          </span>
                        </div>
                        <div className="flex gap-2.5 mt-1 flex-wrap">
                          <span className="text-[10px] text-[var(--muted-foreground)]">
                            ⏱ {step.timeMins} min
                          </span>
                          {step.costDZD > 0 && (
                            <span className="text-[10px] text-[var(--muted-foreground)]">
                              💰 {step.costDZD} DZD
                            </span>
                          )}
                          {step.co2Grams > 0 && (
                            <span className="text-[10px] text-[var(--muted-foreground)]">
                              🌿 {step.co2Grams}g CO₂
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Final destination */}
              <div
                className="flex items-center gap-2.5 mt-1 p-2.5 bg-[var(--accent-to-dim)] border border-[var(--accent-to-border)] rounded-xl animate-float-up opacity-0"
                style={{ animationDelay: "1s" }}
              >
                <div
                  className="w-7 h-7 rounded-full bg-[var(--accent-to-dim)] border border-[var(--accent-to-border)] flex items-center justify-center shrink-0"
                >
                  <MapPin size={12} className="text-[#8b5cf6]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-[var(--foreground)] m-0">
                    You have arrived!
                  </p>
                  <p className="text-[10px] text-[var(--muted-foreground)] m-0 truncate">
                    {endNode.name}
                  </p>
                </div>
              </div>
            </div>

            {/* Back button */}
            <button
              onClick={() => navigate(state.returnPath || "/user", {
                state: {
                  startNode: state.startNode,
                  endNode: state.endNode,
                  timeWeight: state.timeWeight,
                  costWeight: state.costWeight,
                  co2Weight: state.co2Weight,
                  nodes: state.nodes,
                  algorithm: state.algorithm,
                  heuristic: state.heuristic
                }
              })}
              style={{
                width: "100%",
                padding: "13px",
                borderRadius: "0.875rem",
                background: "var(--secondary)",
                border: "1px solid var(--border)",
                cursor: "pointer",
                color: "var(--secondary-foreground)",
                fontSize: "14px",
                fontWeight: 600,
                transition: "all 0.2s ease",
                marginTop: "12px",
              }}
            >
              ← Plan Another Route
            </button>
          </div>

          {/* Map Area Section */}
          <div className="w-full lg:flex-1 px-2 sm:px-4 lg:px-0 pb-4 lg:pb-0 flex flex-col min-h-[450px]">
            <div className="relative w-full flex-1 min-h-[400px] lg:h-full bg-slate-100 dark:bg-slate-900 rounded-2xl overflow-hidden border border-[var(--border)]">
              <AlgiersMap
                startNode={startNode}
                endNode={endNode}
                routeResult={result}
                onNodeSelect={() => { }}
                selectMode="start"
                nodes={nodes}
              />

              {/* Floating metrics overlay overlay */}
              <div
                className="absolute top-3 right-3 z-[1000] flex flex-col gap-2 animate-float-up opacity-0"
                style={{ animationDelay: "0.2s" }}
              >
                {[
                  { icon: "⏱", label: `${result.totalTime} min`, color: "var(--neon)", border: "rgba(0,212,200,0.3)" },
                  { icon: "💰", label: `${result.totalCost} DZD`, color: "#f59e0b", border: "rgba(245,158,11,0.3)" },
                  { icon: "🌿", label: `${result.totalCO2}g CO₂`, color: "#10b981", border: "rgba(16,185,129,0.3)" },
                ].map(item => (
                  <div
                    key={item.label}
                    className="px-2.5 py-1.5 sm:px-3 sm:py-2 bg-[var(--card)]/95 backdrop-blur-md border rounded-xl flex items-center gap-2 shadow-lg"
                    style={{ borderColor: item.border }}
                  >
                    <span className="text-xs sm:text-sm">{item.icon}</span>
                    <span className="text-[11px] sm:text-xs font-bold" style={{ color: item.color }}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showCompareModal && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)",
          zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px"
        }}>
          <div style={{
            background: "var(--card)", borderRadius: "16px", padding: "24px",
            width: "100%", maxWidth: "800px", maxHeight: "90vh", overflowY: "auto",
            boxShadow: "0 10px 40px rgba(0,0,0,0.2)", border: "1px solid var(--border)"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h2 style={{ fontSize: "20px", fontWeight: "bold", margin: 0, color: "var(--foreground)" }}>Algorithm Comparison</h2>
              <button onClick={() => setShowCompareModal(false)} style={{
                background: "transparent", border: "none", color: "var(--muted-foreground)", cursor: "pointer"
              }}>
                <X size={24} />
              </button>
            </div>

            {comparing ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "40px" }}>
                <div style={{
                  width: "40px", height: "40px", border: "3px solid var(--border)", borderTopColor: "var(--neon)",
                  borderRadius: "50%", animation: "spin-ring 0.8s linear infinite"
                }} />
                <p style={{ marginTop: "16px", color: "var(--foreground)", fontWeight: 600 }}>Comparing algorithms...</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
                {/* Chart 1: Nodes Expanded */}
                <div>
                  <h3 style={{ fontSize: "14px", fontWeight: 600, color: "var(--foreground)", marginBottom: "16px", display: "flex", justifyContent: "space-between" }}>
                    <span>Nodes Expanded by Algorithm</span>
                  </h3>
                  <div style={{ display: "flex", alignItems: "flex-end", height: "200px", gap: "8px", paddingBottom: "30px", borderBottom: "1px solid var(--border)", position: "relative" }}>
                    {compareResults.map((r, idx) => {
                      const maxNodes = Math.max(...compareResults.map(x => x.nodes || 0));
                      const heightPct = r.nodes ? (r.nodes / (maxNodes || 1)) * 100 : 0;
                      const colors = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899"];
                      return (
                        <div key={`n-${r.algo}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", height: "100%" }}>
                          <div style={{ flex: 1, display: "flex", alignItems: "flex-end", width: "100%", justifyContent: "center" }}>
                            <div style={{
                              width: "100%", maxWidth: "60px", height: `${heightPct}%`, backgroundColor: colors[idx % colors.length],
                              borderRadius: "4px 4px 0 0", minHeight: r.nodes ? "4px" : "0", transition: "height 0.5s ease"
                            }} />
                          </div>
                          <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--foreground)" }}>{r.nodes ?? "N/A"}</span>
                          <span style={{ fontSize: "10px", color: "var(--muted-foreground)", textAlign: "center", width: "100%", whiteSpace: "normal" }}>{r.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Chart 2: Time Spent */}
                <div>
                  <h3 style={{ fontSize: "14px", fontWeight: 600, color: "var(--foreground)", marginBottom: "16px", display: "flex", justifyContent: "space-between" }}>
                    <span>Time Spent by Algorithm (ms)</span>
                  </h3>
                  <div style={{ display: "flex", alignItems: "flex-end", height: "200px", gap: "8px", paddingBottom: "30px", borderBottom: "1px solid var(--border)", position: "relative" }}>
                    {compareResults.map((r, idx) => {
                      const maxTime = Math.max(...compareResults.map(x => x.time || 0));
                      const heightPct = r.time ? (r.time / (maxTime || 1)) * 100 : 0;
                      const colors = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899"];
                      return (
                        <div key={`t-${r.algo}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", height: "100%" }}>
                          <div style={{ flex: 1, display: "flex", alignItems: "flex-end", width: "100%", justifyContent: "center" }}>
                            <div style={{
                              width: "100%", maxWidth: "60px", height: `${heightPct}%`, backgroundColor: colors[idx % colors.length],
                              borderRadius: "4px 4px 0 0", minHeight: r.time ? "4px" : "0", transition: "height 0.5s ease"
                            }} />
                          </div>
                          <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--foreground)" }}>{r.time ? r.time.toFixed(2) : "N/A"}</span>
                          <span style={{ fontSize: "10px", color: "var(--muted-foreground)", textAlign: "center", width: "100%", whiteSpace: "normal" }}>{r.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile styles - updated for 770px stability */}
      <style>{`
        @media (max-width: 770px) {
          .results-layout {
            padding: 12px !important;
            gap: 12px !important;
          }
          .results-layout > div:first-child {
            width: 100% !important;
            height: auto !important;
            border-radius: 16px !important;
            padding: 16px !important;
            background: var(--card) !important;
            border: 1px solid var(--border) !important;
          }
          .results-layout > div:last-child {
            width: 100% !important;
            height: 500px !important;
            min-height: 400px !important;
            border-radius: 16px !important;
            border: 1px solid var(--border) !important;
            overflow: hidden !important;
          }
        }
      `}</style>


    </div>
  );
}
