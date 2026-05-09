import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from "react-leaflet";
import { Icon } from "leaflet";
import { motion } from "framer-motion";
import { useRouteContext } from "../context/RouteContext";
import { fetchNodes, fetchAStarRoute, fetchBidirectionalRoute, fetchDijkstraRoute } from "../api/routingApi";
import { WeightSliders } from "../components/Controls/WeightSliders";
import { Loader } from "../components/Common/Loader";
import "leaflet/dist/leaflet.css";

const MODE_COLORS = {
  Walk: "#94A3B8",
  Bus: "#F59E0B",
  Tram: "#10B981",
  Train: "#3B82F6",
};

const ALGORITHM_COLORS = {
  astar: "#3B82F6",
  bidirectional: "#F59E0B",
  dijkstra: "#10B981",
};

const ALGORITHM_INFO = {
  astar: { name: "A* Search", short: "A*", color: "#3B82F6", icon: "⚡" },
  bidirectional: { name: "Bidirectional A*", short: "Bi-A*", color: "#F59E0B", icon: "↔" },
  dijkstra: { name: "Dijkstra", short: "Dijkstra", color: "#10B981", icon: "◎" },
};

const ALGO_KEYS = ["astar", "bidirectional", "dijkstra"];

/** Same scale as backend `app.core.config` — weighted edge cost uses these divisors. */
const NORM_TIME = 1.0;
const NORM_PRICE = 10.0;
const NORM_CO2 = 20.0;

function normalizeWeightsLikeBackend(w) {
  const wt = Math.max(0, Number(w.time) || 0);
  const wp = Math.max(0, Number(w.price) || 0);
  const wc = Math.max(0, Number(w.co2) || 0);
  const sum = wt + wp + wc;
  if (sum <= 0) return { time: 0.33, price: 0.33, co2: 0.34 };
  return { time: wt / sum, price: wp / sum, co2: wc / sum };
}

/** Lower is better — matches sum of per-edge costs on an optimal path under the same weights. */
function weightedRouteUtility(metrics, nw) {
  if (!metrics) return null;
  const t = Number(metrics.total_time_mins) || 0;
  const p = Number(metrics.total_price_dzd) || 0;
  const c = Number(metrics.total_co2_grams) || 0;
  return (
    nw.time * (t / NORM_TIME) + nw.price * (p / NORM_PRICE) + nw.co2 * (c / NORM_CO2)
  );
}

const WEIGHT_SCENARIOS = [
  { id: "sliders", label: "Your current sliders", useContextWeights: true },
  { id: "time", label: "Time-focused", weights: { time: 0.85, price: 0.075, co2: 0.075 } },
  { id: "price", label: "Cost-focused", weights: { time: 0.075, price: 0.85, co2: 0.075 } },
  { id: "co2", label: "CO₂-focused", weights: { time: 0.075, price: 0.075, co2: 0.85 } },
  { id: "balanced", label: "Balanced", weights: { time: 0.33, price: 0.33, co2: 0.34 } },
];

function buildSeriesUtilities(series, nw) {
  return ALGO_KEYS.map((key) => {
    const s = series.find((x) => x.key === key);
    const m = s?.meta?.metrics;
    const u = m != null ? weightedRouteUtility(m, nw) : null;
    return {
      key,
      meta: s?.meta,
      metrics: m,
      utility: u,
      time: m != null ? Number(m.total_time_mins) || 0 : null,
      price: m != null ? Number(m.total_price_dzd) || 0 : null,
      co2: m != null ? Number(m.total_co2_grams) || 0 : null,
      nodes: s?.meta?.nodes_expanded ?? null,
    };
  }).filter((row) => row.utility != null && Number.isFinite(row.utility));
}

function pickMinBy(rows, getVal) {
  let best = null;
  for (const r of rows) {
    const v = getVal(r);
    if (v == null || !Number.isFinite(v)) continue;
    if (best == null || v < best.val) best = { row: r, val: v };
  }
  return best;
}

/** Radar: distance from center = relative quality (1 = best on that axis, lower raw metric is better). */
function RadarComparisonSVG({ series }) {
  const rows = ALGO_KEYS.map((key) => {
    const s = series.find((x) => x.key === key);
    const m = s?.meta?.metrics;
    if (!m) return null;
    return {
      key,
      t: Number(m.total_time_mins) || 0,
      p: Number(m.total_price_dzd) || 0,
      c: Number(m.total_co2_grams) || 0,
    };
  }).filter(Boolean);

  if (rows.length < 2) return null;

  const minT = Math.min(...rows.map((r) => r.t), 1e-9);
  const minP = Math.min(...rows.map((r) => r.p), 1e-9);
  const minC = Math.min(...rows.map((r) => r.c), 1e-9);

  const cx = 120;
  const cy = 110;
  const R = 72;
  const angles = [-Math.PI / 2, (5 * Math.PI) / 6, Math.PI / 6];

  const axisEnds = angles.map((a) => [cx + R * Math.cos(a), cy + R * Math.sin(a)]);

  const polygons = rows.map((r) => {
    const qt = minT / Math.max(r.t, 1e-9);
    const qp = minP / Math.max(r.p, 1e-9);
    const qc = minC / Math.max(r.c, 1e-9);
    const vals = [qt, qp, qc];
    const pts = vals.map((q, i) => {
      const rad = R * Math.min(q, 1.05);
      return [cx + rad * Math.cos(angles[i]), cy + rad * Math.sin(angles[i])];
    });
    const pointsAttr = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    return { key: r.key, pointsAttr, fill: ALGORITHM_COLORS[r.key] };
  });

  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4">
      <h3 className="text-sm font-medium text-slate-300 mb-1">Relative route quality (radar)</h3>
      <p className="text-[11px] text-slate-500 mb-3">
        Axes: time, cost, CO₂. Distance from center combines how close each route is to the best value on each axis (inner is better).
      </p>
      <svg viewBox="0 0 240 220" className="w-full max-w-[280px] mx-auto" role="img" aria-label="Radar comparison">
        {axisEnds.map((end, i) => (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={end[0]}
            y2={end[1]}
            stroke="#475569"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
        ))}
        <polygon
          points={axisEnds.map((e) => `${e[0]},${e[1]}`).join(" ")}
          fill="none"
          stroke="#64748B"
          strokeWidth="1"
        />
        <text x={axisEnds[0][0]} y={axisEnds[0][1] - 8} textAnchor="middle" className="fill-slate-400 text-[10px]">
          Time
        </text>
        <text x={axisEnds[1][0] - 12} y={axisEnds[1][1] + 4} textAnchor="middle" className="fill-slate-400 text-[10px]">
          DZD
        </text>
        <text x={axisEnds[2][0] + 12} y={axisEnds[2][1] + 4} textAnchor="middle" className="fill-slate-400 text-[10px]">
          CO₂
        </text>
        {polygons.map((pl, idx) => (
          <polygon
            key={pl.key}
            points={pl.pointsAttr}
            fill={pl.fill}
            fillOpacity={0.12 + idx * 0.06}
            stroke={pl.fill}
            strokeWidth="2"
            strokeOpacity="0.9"
          />
        ))}
        <g transform="translate(8, 188)">
          {polygons.map((pl, i) => (
            <g key={pl.key} transform={`translate(0, ${i * 14})`}>
              <rect width="10" height="10" rx="2" fill={pl.fill} />
              <text x="16" y="9" className="fill-slate-300 text-[10px]">
                {ALGORITHM_INFO[pl.key].name}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/** Grouped vertical bars: one cluster per metric. */
function GroupedMetricsBarSVG({ series }) {
  const metrics = [
    { key: "total_time_mins", label: "Time (min)", format: (v) => Number(v).toFixed(1) },
    { key: "total_price_dzd", label: "Cost (DZD)", format: (v) => Number(v).toFixed(0) },
    { key: "total_co2_grams", label: "CO₂ (g)", format: (v) => Number(v).toFixed(1) },
  ];

  const data = ALGO_KEYS.map((key) => {
    const s = series.find((x) => x.key === key);
    const m = s?.meta?.metrics;
    if (!m) return null;
    return {
      key,
      values: metrics.map((met) => Number(m[met.key]) || 0),
    };
  }).filter(Boolean);

  if (data.length === 0) return null;

  const maxPerMetric = metrics.map((_, j) => Math.max(...data.map((d) => d.values[j]), 1e-9));

  const W = 320;
  const H = 200;
  const padL = 36;
  const padB = 52;
  const padT = 16;
  const chartW = W - padL - 12;
  const chartH = H - padT - padB;
  const groupW = chartW / 3;
  const barW = (groupW * 0.55) / data.length;

  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4">
      <h3 className="text-sm font-medium text-slate-300 mb-1">Side-by-side metrics</h3>
      <p className="text-[11px] text-slate-500 mb-2">Bar height ∝ raw value; shorter is better for all three.</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md mx-auto" role="img">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + chartH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - 12} y2={y} stroke="#334155" strokeWidth="1" />
              <text x={4} y={y + 3} className="fill-slate-500 text-[9px]">
                {t === 1 ? "0" : ""}
              </text>
            </g>
          );
        })}
        {metrics.map((met, gi) => {
          const gx = padL + gi * groupW + groupW * 0.12;
          return (
            <g key={met.key}>
              {data.map((d, bi) => {
                const v = d.values[gi];
                const h = (v / maxPerMetric[gi]) * chartH;
                const x = gx + bi * (barW + 3);
                const y = padT + chartH - h;
                return (
                  <rect
                    key={d.key}
                    x={x}
                    y={y}
                    width={barW}
                    height={Math.max(h, 1)}
                    fill={ALGORITHM_COLORS[d.key]}
                    rx="2"
                  />
                );
              })}
              <text x={gx + (data.length * (barW + 3)) / 2} y={H - 28} textAnchor="middle" className="fill-slate-400 text-[10px]">
                {met.label}
              </text>
            </g>
          );
        })}
        <g transform={`translate(${padL}, ${H - 12})`}>
          {data.map((d, i) => (
            <g key={d.key} transform={`translate(${i * 72}, 0)`}>
              <rect width="10" height="10" rx="2" fill={ALGORITHM_COLORS[d.key]} />
              <text x="14" y="9" className="fill-slate-300 text-[9px]">
                {ALGORITHM_INFO[d.key].short}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

function WeightedUtilityBarChart({ rows, nw }) {
  if (rows.length === 0) return null;
  const maxU = Math.max(...rows.map((r) => r.utility), 1e-9);
  const winner = pickMinBy(rows, (r) => r.utility);

  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4">
      <h3 className="text-sm font-medium text-slate-300 mb-1">Weighted cost (your sliders)</h3>
      <p className="text-[11px] text-slate-500 mb-3">
        Uses backend formula:{" "}
        <span className="font-mono text-slate-400">
          w_time·time/{NORM_TIME}+w_price·price/{NORM_PRICE}+w_co2·CO₂/{NORM_CO2}
        </span>{" "}
        with normalized weights ({(nw.time * 100).toFixed(0)}% / {(nw.price * 100).toFixed(0)}% / {(nw.co2 * 100).toFixed(0)}%). Lower bar is better.
      </p>
      <div className="space-y-2">
        {rows.map((r) => {
          const pct = (r.utility / maxU) * 100;
          const isWin = winner && r.key === winner.row.key;
          return (
            <div key={r.key}>
              <div className="flex justify-between text-xs mb-0.5">
                <span className={isWin ? "text-emerald-300 font-medium" : "text-slate-400"}>
                  {ALGORITHM_INFO[r.key].icon} {ALGORITHM_INFO[r.key].name}
                  {isWin ? " · best" : ""}
                </span>
                <span className="font-mono text-slate-300">{r.utility.toFixed(3)}</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-700/80 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: ALGORITHM_COLORS[r.key],
                    opacity: isWin ? 1 : 0.65,
                    boxShadow: isWin ? "0 0 12px rgba(52, 211, 153, 0.35)" : undefined,
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EfficiencyScatterSVG({ series }) {
  const rows = buildSeriesUtilities(series, normalizeWeightsLikeBackend({ time: 0.33, price: 0.33, co2: 0.34 }));
  if (rows.length < 2) return null;

  const maxN = Math.max(...rows.map((r) => r.nodes || 0), 1);
  const utilities = rows.map((r) => r.utility);
  const minU = Math.min(...utilities);
  const maxU = Math.max(...utilities);
  const span = Math.max(maxU - minU, 1e-6);

  const W = 300;
  const H = 180;
  const pl = 40;
  const pb = 32;
  const pt = 14;
  const cw = W - pl - 16;
  const ch = H - pb - pt;

  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4">
      <h3 className="text-sm font-medium text-slate-300 mb-1">Search effort vs balanced cost</h3>
      <p className="text-[11px] text-slate-500 mb-2">X: nodes expanded · Y: utility under balanced weights (lower is better).</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md mx-auto">
        <line x1={pl} y1={pt} x2={pl} y2={pt + ch} stroke="#475569" />
        <line x1={pl} y1={pt + ch} x2={pl + cw} y2={pt + ch} stroke="#475569" />
        <text x={pl + cw / 2} y={H - 6} textAnchor="middle" className="fill-slate-500 text-[10px]">
          Nodes expanded
        </text>
        <text
          x={12}
          y={pt + ch / 2}
          textAnchor="middle"
          className="fill-slate-500 text-[10px]"
          transform={`rotate(-90, 12, ${pt + ch / 2})`}
        >
          Utility
        </text>
        {rows.map((r) => {
          const nx = pl + (r.nodes / maxN) * cw;
          const uy = pt + ch - ((r.utility - minU) / span) * ch;
          return (
            <g key={r.key}>
              <circle cx={nx} cy={uy} r="9" fill={ALGORITHM_COLORS[r.key]} fillOpacity="0.85" />
              <text x={nx + 12} y={uy + 4} className="fill-slate-300 text-[9px]">
                {ALGORITHM_INFO[r.key].short}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ScenarioWinnerTable({ series, contextWeights }) {
  const scenarios = WEIGHT_SCENARIOS.map((sc) => {
    const nw = sc.useContextWeights
      ? normalizeWeightsLikeBackend(contextWeights)
      : normalizeWeightsLikeBackend(sc.weights);
    const rows = buildSeriesUtilities(series, nw);
    const winner = pickMinBy(rows, (r) => r.utility);
    return {
      ...sc,
      nw,
      rows,
      winner,
    };
  }).filter((s) => s.rows.length > 0);

  if (scenarios.length === 0) return null;

  const baseRows = scenarios[0]?.rows ?? [];
  const perMetric = {
    time: pickMinBy(baseRows, (r) => r.time),
    price: pickMinBy(baseRows, (r) => r.price),
    co2: pickMinBy(baseRows, (r) => r.co2),
    nodes: pickMinBy(baseRows, (r) => (r.nodes != null ? r.nodes : Infinity)),
  };

  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-700">
        <h3 className="text-sm font-medium text-slate-300">Best algorithm by weighting scenario</h3>
        <p className="text-[11px] text-slate-500 mt-1">
          Each row recomputes the weighted utility (same formula as the backend). Lower utility is better. Scenarios help you see when rankings change if you had prioritized time, cost, or CO₂ instead.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-700">
              <th className="p-3 font-medium">Scenario</th>
              <th className="p-3 font-medium">Weights (time / price / CO₂)</th>
              <th className="p-3 font-medium">Best route (lowest utility)</th>
            </tr>
          </thead>
          <tbody>
            {scenarios.map((s) => (
              <tr key={s.id} className="border-b border-slate-700/50 text-slate-300">
                <td className="p-3 text-slate-200">{s.label}</td>
                <td className="p-3 font-mono text-[10px] text-slate-400">
                  {(s.nw.time * 100).toFixed(0)}% / {(s.nw.price * 100).toFixed(0)}% / {(s.nw.co2 * 100).toFixed(0)}%
                </td>
                <td className="p-3">
                  {s.winner ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ALGORITHM_COLORS[s.winner.row.key] }} />
                      {ALGORITHM_INFO[s.winner.row.key].name}
                      <span className="text-slate-500">({s.winner.val.toFixed(3)})</span>
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-3 border-t border-slate-700/80 text-[11px] text-slate-500">
        For this start/end (same for every scenario): lowest time{" "}
        <span className="text-slate-300">{perMetric.time ? ALGORITHM_INFO[perMetric.time.row.key].short : "—"}</span>, lowest
        cost{" "}
        <span className="text-slate-300">{perMetric.price ? ALGORITHM_INFO[perMetric.price.row.key].short : "—"}</span>, lowest CO₂{" "}
        <span className="text-slate-300">{perMetric.co2 ? ALGORITHM_INFO[perMetric.co2.row.key].short : "—"}</span>, fewest expanded
        nodes{" "}
        <span className="text-slate-300">{perMetric.nodes ? ALGORITHM_INFO[perMetric.nodes.row.key].short : "—"}</span>.
      </div>
    </div>
  );
}

function BestForYourWeightsCallout({ series, contextWeights }) {
  const nw = normalizeWeightsLikeBackend(contextWeights);
  const rows = buildSeriesUtilities(series, nw);
  const winner = pickMinBy(rows, (r) => r.utility);
  const bestTime = pickMinBy(rows, (r) => r.time);
  const bestPrice = pickMinBy(rows, (r) => r.price);
  const bestCo2 = pickMinBy(rows, (r) => r.co2);
  const bestNodes = pickMinBy(rows, (r) => r.nodes ?? Infinity);

  if (!winner) return null;

  return (
    <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-4">
      <div className="text-xs font-medium text-emerald-400 uppercase tracking-wide mb-2">Summary for your sliders</div>
      <p className="text-sm text-white mb-3">
        <span className="font-semibold" style={{ color: ALGORITHM_COLORS[winner.row.key] }}>
          {ALGORITHM_INFO[winner.row.key].name}
        </span>{" "}
        has the lowest weighted cost ({winner.val.toFixed(3)}) with your current weights.
      </p>
      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
        <div>
          Lowest time:{" "}
          <span className="text-slate-200">{bestTime ? ALGORITHM_INFO[bestTime.row.key].short : "—"}</span>
        </div>
        <div>
          Lowest cost:{" "}
          <span className="text-slate-200">{bestPrice ? ALGORITHM_INFO[bestPrice.row.key].short : "—"}</span>
        </div>
        <div>
          Lowest CO₂:{" "}
          <span className="text-slate-200">{bestCo2 ? ALGORITHM_INFO[bestCo2.row.key].short : "—"}</span>
        </div>
        <div>
          Fewest node expansions:{" "}
          <span className="text-slate-200">{bestNodes ? ALGORITHM_INFO[bestNodes.row.key].short : "—"}</span>
        </div>
      </div>
    </div>
  );
}

const startIcon = new Icon({
  iconUrl:
    "data:image/svg+xml;base64," +
    btoa(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#22C55E" width="32" height="32"><circle cx="12" cy="12" r="10" fill="#22C55E"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`
    ),
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const endIcon = new Icon({
  iconUrl:
    "data:image/svg+xml;base64," +
    btoa(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#EF4444" width="32" height="32"><circle cx="12" cy="12" r="10" fill="#EF4444"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`
    ),
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const defaultCenter = [36.7538, 3.0588];
const defaultZoom = 13;

const FitBounds = ({ positions }) => {
  const map = useMap();
  useEffect(() => {
    if (positions.length > 1) {
      map.fitBounds(positions, { padding: [48, 48] });
    }
  }, [positions, map]);
  return null;
};

const StartEndMarkers = ({ route }) => {
  if (!route?.length) return null;
  return (
    <>
      {route[0] && (
        <Marker position={[route[0].lat, route[0].lon]} icon={startIcon}>
          <Popup>
            <div className="text-sm font-medium text-green-400">Start: {route[0].name}</div>
          </Popup>
        </Marker>
      )}
      {route[route.length - 1] && (
        <Marker position={[route[route.length - 1].lat, route[route.length - 1].lon]} icon={endIcon}>
          <Popup>
            <div className="text-sm font-medium text-red-400">End: {route[route.length - 1].name}</div>
          </Popup>
        </Marker>
      )}
    </>
  );
};

const RoutePolylines = ({ route, algorithmColor, opacity = 0.5 }) => {
  if (!route || route.length < 2) return null;

  const segments = [];
  for (let i = 0; i < route.length - 1; i++) {
    const currentStep = route[i];
    const nextStep = route[i + 1];
    const mode = nextStep.mode || currentStep.mode || "Walk";
    segments.push({
      positions: [
        [currentStep.lat, currentStep.lon],
        [nextStep.lat, nextStep.lon],
      ],
      mode,
    });
  }

  return (
    <>
      {segments.map((segment, idx) => (
        <Polyline
          key={`${algorithmColor}-${idx}`}
          positions={segment.positions}
          pathOptions={{
            color: algorithmColor,
            weight: 4,
            opacity,
            dashArray: segment.mode === "Walk" ? "8 6" : undefined,
          }}
        />
      ))}
    </>
  );
};

function modeSharesFromRoute(route) {
  if (!route?.length) return {};
  const shares = {};
  for (const step of route) {
    const m = step.mode || "Walk";
    const d = Number(step.distance_km);
    const w = Number.isFinite(d) && d > 0 ? d : 1;
    shares[m] = (shares[m] || 0) + w;
  }
  const total = Object.values(shares).reduce((a, b) => a + b, 0) || 1;
  for (const k of Object.keys(shares)) {
    shares[k] = shares[k] / total;
  }
  return shares;
}

function HorizontalBarChart({ title, rows, unit = "" }) {
  const maxVal = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4">
      <h3 className="text-sm font-medium text-slate-300 mb-3">{title}</h3>
      <div className="space-y-3">
        {rows.map((row) => (
          <div key={row.key}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400 flex items-center gap-1.5">
                <span>{row.icon}</span>
                {row.label}
              </span>
              <span className="text-white font-mono">
                {typeof row.value === "number" ? row.value.toLocaleString() : row.value}
                {unit}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-700/80 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: row.color }}
                initial={{ width: 0 }}
                animate={{ width: `${(row.value / maxVal) * 100}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MetricsComparisonChart({ series }) {
  const metrics = [
    { key: "total_time_mins", label: "Time (min)", format: (v) => v?.toFixed(1) ?? "—" },
    { key: "total_co2_grams", label: "CO₂ (g)", format: (v) => v?.toFixed(1) ?? "—" },
    { key: "total_price_dzd", label: "Cost (DZD)", format: (v) => v?.toFixed(0) ?? "—" },
  ];

  const maxByMetric = {};
  for (const m of metrics) {
    maxByMetric[m.key] = Math.max(
      ...series.filter((s) => s.meta).map((s) => Number(s.meta?.metrics?.[m.key]) || 0),
      1
    );
  }

  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4">
      <h3 className="text-sm font-medium text-slate-300 mb-4">Route metrics comparison</h3>
      <div className="space-y-5">
        {metrics.map((m) => (
          <div key={m.key}>
            <div className="text-xs text-slate-500 mb-2">{m.label}</div>
            <div className="space-y-2">
              {series.map((s) => {
                const raw = s.meta ? Number(s.meta.metrics?.[m.key]) : 0;
                const pct = (raw / maxByMetric[m.key]) * 100;
                return (
                  <div key={s.key} className="flex items-center gap-2">
                    <span className="text-lg w-6 shrink-0">{ALGORITHM_INFO[s.key].icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="h-2.5 rounded-full bg-slate-700/80 overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: ALGORITHM_COLORS[s.key] }}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.45 }}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-slate-300 font-mono w-16 text-right shrink-0">
                      {s.meta ? m.format(s.meta.metrics?.[m.key]) : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ModeMixChart({ series }) {
  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4">
      <h3 className="text-sm font-medium text-slate-300 mb-4">Mode mix by algorithm (by distance weight)</h3>
      <div className="space-y-4">
        {series.map((s) => {
          const shares = modeSharesFromRoute(s.route);
          const modes = Object.keys(shares);
          if (!modes.length) {
            return (
              <div key={s.key} className="text-xs text-slate-500">
                {ALGORITHM_INFO[s.key].name}: no route
              </div>
            );
          }
          return (
            <div key={s.key}>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-sm">{ALGORITHM_INFO[s.key].icon}</span>
                <span className="text-xs text-slate-400">{ALGORITHM_INFO[s.key].name}</span>
              </div>
              <div className="flex h-3 rounded-full overflow-hidden ring-1 ring-slate-600">
                {modes.map((mode) => (
                  <motion.div
                    key={mode}
                    className="h-full"
                    style={{
                      backgroundColor: MODE_COLORS[mode] || "#64748B",
                      width: `${shares[mode] * 100}%`,
                    }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    title={`${mode}: ${(shares[mode] * 100).toFixed(0)}%`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-[10px] text-slate-500">
                {modes.map((mode) => (
                  <span key={mode} className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: MODE_COLORS[mode] || "#64748B" }} />
                    {mode}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AlgorithmResultTable({ series }) {
  return (
    <div className="rounded-xl bg-slate-800/50 border border-slate-700 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-700">
        <h3 className="text-sm font-medium text-slate-300">Numeric results</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-700">
              <th className="p-3 font-medium">Algorithm</th>
              <th className="p-3 font-medium">Stops</th>
              <th className="p-3 font-medium">Nodes expanded</th>
              <th className="p-3 font-medium">Time (min)</th>
              <th className="p-3 font-medium">CO₂ (g)</th>
              <th className="p-3 font-medium">DZD</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s) => {
              const m = s.meta?.metrics;
              return (
                <tr key={s.key} className="border-b border-slate-700/50 text-slate-300">
                  <td className="p-3">
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ALGORITHM_COLORS[s.key] }} />
                      {ALGORITHM_INFO[s.key].name}
                    </span>
                  </td>
                  <td className="p-3 font-mono">{s.route?.length ?? "—"}</td>
                  <td className="p-3 font-mono">{s.meta?.nodes_expanded ?? "—"}</td>
                  <td className="p-3 font-mono">{m ? m.total_time_mins?.toFixed(1) : "—"}</td>
                  <td className="p-3 font-mono">{m ? m.total_co2_grams?.toFixed(1) : "—"}</td>
                  <td className="p-3 font-mono">{m ? m.total_price_dzd?.toFixed(0) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const MapLegend = () => (
  <div className="absolute bottom-4 right-4 z-[1000] p-3 rounded-lg bg-slate-900/90 backdrop-blur border border-slate-700 max-w-[200px]">
    <div className="text-xs font-medium text-slate-400 mb-2">Algorithms on map</div>
    <div className="space-y-1">
      {ALGO_KEYS.map((k) => (
        <div key={k} className="flex items-center gap-2 text-xs text-slate-300">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: ALGORITHM_COLORS[k] }} />
          {ALGORITHM_INFO[k].name}
        </div>
      ))}
    </div>
  </div>
);

export default function AlgorithmAnalytics() {
  const {
    startNode,
    setStartNode,
    endNode,
    setEndNode,
    weights,
    loading,
    setLoading,
    error,
    setError,
    routeAstar,
    setRouteAstar,
    routeBi,
    setRouteBi,
    routeDijkstra,
    setRouteDijkstra,
    astarMeta,
    setAstarMeta,
    biMeta,
    setBiMeta,
    dijkstraMeta,
    setDijkstraMeta,
    clearRoutes,
  } = useRouteContext();

  const [nodes, setNodes] = useState([]);
  const [algoErrors, setAlgoErrors] = useState({ astar: null, bidirectional: null, dijkstra: null });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await fetchNodes();
      if (!cancelled && result.data?.nodes?.length) {
        setNodes(result.data.nodes);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const nodeIdSet = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const startValid = startNode != null && nodeIdSet.has(startNode);
  const endValid = endNode != null && nodeIdSet.has(endNode);

  const runTripleComparison = useCallback(async () => {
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
    setAlgoErrors({ astar: null, bidirectional: null, dijkstra: null });
    clearRoutes();

    const payload = {
      start: startNode,
      end: endNode,
      weights: {
        time: parseFloat(weights.time),
        price: parseFloat(weights.price),
        co2: parseFloat(weights.co2),
      },
    };

    const [ar, br, dr] = await Promise.all([
      fetchAStarRoute(payload),
      fetchBidirectionalRoute(payload),
      fetchDijkstraRoute(payload),
    ]);

    const nextErr = { astar: null, bidirectional: null, dijkstra: null };

    const apply = (result, setRoute, setMeta, errKey) => {
      if (result.error) {
        nextErr[errKey] = result.error;
        setRoute(null);
        setMeta(null);
        return;
      }
      const data = result.data;
      if (data?.status === "success") {
        setRoute(data.route_steps || []);
        setMeta({ ...data.meta, metrics: data.metrics });
      } else {
        nextErr[errKey] = data?.message || "No route";
        setRoute(null);
        setMeta(null);
      }
    };

    apply(ar, setRouteAstar, setAstarMeta, "astar");
    apply(br, setRouteBi, setBiMeta, "bidirectional");
    apply(dr, setRouteDijkstra, setDijkstraMeta, "dijkstra");

    setAlgoErrors(nextErr);
    setLoading(false);
  }, [
    startNode,
    endNode,
    startValid,
    endValid,
    weights,
    setLoading,
    setError,
    clearRoutes,
    setRouteAstar,
    setRouteBi,
    setRouteDijkstra,
    setAstarMeta,
    setBiMeta,
    setDijkstraMeta,
  ]);

  const series = useMemo(
    () => [
      { key: "astar", route: routeAstar, meta: astarMeta },
      { key: "bidirectional", route: routeBi, meta: biMeta },
      { key: "dijkstra", route: routeDijkstra, meta: dijkstraMeta },
    ],
    [routeAstar, routeBi, routeDijkstra, astarMeta, biMeta, dijkstraMeta]
  );

  const hasAnyResult = series.some((s) => s.meta && s.route?.length);

  const nodeRows = useMemo(() => {
    return ALGO_KEYS.map((k) => {
      const s = series.find((x) => x.key === k);
      return {
        key: k,
        label: ALGORITHM_INFO[k].short,
        icon: ALGORITHM_INFO[k].icon,
        color: ALGORITHM_COLORS[k],
        value: s?.meta?.nodes_expanded ?? 0,
      };
    }).filter((r) => series.find((s) => s.key === r.key)?.meta);
  }, [series]);

  const allPositions = useMemo(() => {
    const pts = [];
    for (const s of series) {
      if (s.route?.length) {
        for (const step of s.route) {
          if (step.lat != null && step.lon != null) pts.push([step.lat, step.lon]);
        }
      }
    }
    return pts;
  }, [series]);

  const markerRoute =
    routeAstar?.length >= 2 ? routeAstar : routeBi?.length >= 2 ? routeBi : routeDijkstra?.length >= 2 ? routeDijkstra : null;

  return (
    <div className="h-screen w-screen flex flex-col lg:flex-row overflow-hidden bg-slate-900">
      <div className="w-full lg:w-[480px] xl:w-[520px] border-b lg:border-b-0 lg:border-r border-slate-700/50 flex flex-col max-h-[55vh] lg:max-h-none lg:h-full">
        <div className="p-4 sm:p-5 border-b border-slate-700/50 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-white">Algorithm analytics</h1>
              <p className="text-xs text-slate-400 mt-1">
                Statistics and charts for A*, bidirectional A*, and Dijkstra on the same query.
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0 text-xs">
              <Link to="/heuristic-benchmark" className="text-teal-400 hover:text-teal-300 whitespace-nowrap">
                Heuristic benchmark
              </Link>
              <Link to="/router" className="text-green-400 hover:text-green-300 whitespace-nowrap">
                ← Back to router
              </Link>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Start</label>
              <select
                value={startNode || ""}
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
                value={endNode || ""}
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
            onClick={runTripleComparison}
            disabled={loading || !startNode || !endNode || !startValid || !endValid}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-green-500/20"
          >
            {loading ? "Running all algorithms…" : "Run comparison"}
          </button>

          {loading && <Loader message="Computing routes for all algorithms…" />}

          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">{error}</div>
          )}

          {ALGO_KEYS.some((k) => algoErrors[k]) && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-1">
              <div className="font-medium text-amber-100">Partial failures</div>
              {ALGO_KEYS.map(
                (k) =>
                  algoErrors[k] && (
                    <div key={k}>
                      {ALGORITHM_INFO[k].name}: {algoErrors[k]}
                    </div>
                  )
              )}
            </div>
          )}

          {hasAnyResult && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 pb-6">
              <BestForYourWeightsCallout series={series} contextWeights={weights} />
              <ScenarioWinnerTable series={series} contextWeights={weights} />
              <div className="grid gap-4 sm:grid-cols-1 xl:grid-cols-2">
                <WeightedUtilityBarChart
                  rows={buildSeriesUtilities(series, normalizeWeightsLikeBackend(weights))}
                  nw={normalizeWeightsLikeBackend(weights)}
                />
                <RadarComparisonSVG series={series} />
                <GroupedMetricsBarSVG series={series} />
                <EfficiencyScatterSVG series={series} />
              </div>
              {nodeRows.length > 0 && (
                <HorizontalBarChart title="Search effort (nodes expanded)" rows={nodeRows} />
              )}
              <MetricsComparisonChart series={series} />
              <ModeMixChart series={series} />
              <AlgorithmResultTable series={series} />
            </motion.div>
          )}

          {!hasAnyResult && !loading && (
            <p className="text-xs text-slate-500 text-center py-6">
              Choose endpoints, adjust weights if needed, then run the comparison to populate charts.
            </p>
          )}
        </div>
      </div>

      <div className="flex-1 relative min-h-[45vh] lg:min-h-0">
        <MapContainer center={defaultCenter} zoom={defaultZoom} className="w-full h-full">
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution="© CARTO"
            maxZoom={19}
          />
          {allPositions.length > 1 && <FitBounds positions={allPositions} />}
          {markerRoute && <StartEndMarkers route={markerRoute} />}
          {routeAstar && <RoutePolylines route={routeAstar} algorithmColor={ALGORITHM_COLORS.astar} opacity={0.65} />}
          {routeBi && (
            <RoutePolylines route={routeBi} algorithmColor={ALGORITHM_COLORS.bidirectional} opacity={0.55} />
          )}
          {routeDijkstra && (
            <RoutePolylines route={routeDijkstra} algorithmColor={ALGORITHM_COLORS.dijkstra} opacity={0.45} />
          )}
        </MapContainer>
        <MapLegend />
      </div>
    </div>
  );
}
