import { Routes, Route, useLocation } from "react-router-dom";
import Landing from "./pages/Landing";
import Router from "./pages/Router";

function App() {
  const location = useLocation();
  const isLanding = location.pathname === "/";
  
  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden ${isLanding ? 'landing-page' : ''}`}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/router" element={<Router />} />
      </Routes>
    </div>
  );
}

export default App;