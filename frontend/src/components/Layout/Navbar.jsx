import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";

const navItems = [
  { to: "/map", label: "Map", icon: "map" },
  { to: "/test", label: "Test Algorithms", icon: "test" },
  { to: "/about", label: "About", icon: "info" },
];

const icons = {
  map: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 13l9-3m-9 3v9.382a1 1 0 001.447.894L15 21m0-3l6-3" />
    </svg>
  ),
  test: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0v-3m0 0a2 2 0 00-2-2H9a2 2 0 00-2 2v3" />
    </svg>
  ),
  info: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
};

export const Navbar = () => {
  return (
    <nav className="navbar-gradient h-14 flex items-center justify-between px-4 border-b border-slate-700/50">
      <div className="flex items-center gap-3">
        <motion.div
          whileHover={{ rotate: 360 }}
          transition={{ duration: 0.5 }}
          className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center"
        >
          <span className="text-white font-bold text-sm">GT</span>
        </motion.div>
        <span className="text-lg font-semibold text-white hidden sm:block">Green Transit Router</span>
      </div>

      <div className="flex items-center gap-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `p-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                isActive
                  ? "bg-slate-700/50 text-white"
                  : "text-slate-400 hover:text-white hover:bg-slate-700/30"
              }`
            }
          >
            {icons[item.icon]}
            <span className="hidden md:inline">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default Navbar;