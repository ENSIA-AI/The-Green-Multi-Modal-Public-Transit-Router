import { motion } from "framer-motion";

export const ErrorBox = ({ message }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-3 rounded-lg bg-red-500/10 border border-red-500/30"
    >
      <div className="text-sm text-red-400 font-medium">Error</div>
      <div className="text-xs text-red-300 mt-1">{message}</div>
    </motion.div>
  );
};