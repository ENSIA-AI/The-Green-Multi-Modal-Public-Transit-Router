import { motion } from "framer-motion";

export const Loader = ({ message = "Finding your route..." }) => (
  <div className="flex flex-col items-center gap-4 py-8">
    <svg width="120" height="40" viewBox="0 0 120 40">
      <line x1="0" y1="32" x2="120" y2="32" stroke="#334155" strokeWidth="3" strokeDasharray="8 6" />
      <motion.g animate={{ x: [0, 80, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
        <rect x="0" y="14" width="32" height="18" rx="4" fill="#3B82F6" />
        <rect x="3" y="17" width="8" height="8" rx="2" fill="#BAE6FD" />
        <rect x="14" y="17" width="8" height="8" rx="2" fill="#BAE6FD" />
        <circle cx="7" cy="32" r="4" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
        <circle cx="25" cy="32" r="4" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
      </motion.g>
    </svg>
    <span className="text-sm text-slate-400 animate-pulse">{message}</span>
  </div>
);