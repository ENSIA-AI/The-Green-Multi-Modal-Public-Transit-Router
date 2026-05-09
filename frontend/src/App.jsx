import { Routes, Route, useLocation, Link } from "react-router-dom";
import Landing from "./pages/Landing";
import Router from "./pages/Router";
import AlgorithmAnalytics from "./pages/AlgorithmAnalytics";
import HeuristicBenchmark from "./pages/HeuristicBenchmark";

function App() {
  const location = useLocation();
  const isLanding = location.pathname === "/";
  
  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden ${isLanding ? 'landing-page' : ''}`}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/router"
          element={
            <>
              <div className="fixed top-3 right-3 z-[10000] flex flex-col sm:flex-row gap-2 items-end sm:items-center">
                <Link
                  to="/heuristic-benchmark"
                  className="rounded-lg bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-teal-300 shadow-lg ring-1 ring-slate-600 hover:bg-slate-800 hover:text-teal-200"
                >
                  Heuristic benchmark
                </Link>
                <Link
                  to="/analytics"
                  className="rounded-lg bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-emerald-400 shadow-lg ring-1 ring-slate-600 hover:bg-slate-800 hover:text-emerald-300"
                >
                  Algorithm analytics
                </Link>
              </div>
              <Router />
            </>
          }
        />
        <Route path="/analytics" element={<AlgorithmAnalytics />} />
        <Route path="/heuristic-benchmark" element={<HeuristicBenchmark />} />
      </Routes>
    </div>
  );
}

export default App;