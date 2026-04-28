import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useRouteContext } from "../../context/RouteContext";

export const WeightSliders = () => {
  const { weights, setWeights } = useRouteContext();
  const [localWeights, setLocalWeights] = useState(weights);
  const debounceRef = useRef(null);

  useEffect(() => {
    setLocalWeights(weights);
  }, [weights]);

  const handleChange = (key, value) => {
    const newValue = parseFloat(value);
    const remaining = 1.0 - newValue;

    const otherKeys = Object.keys(weights).filter((k) => k !== key);
    const otherTotal = otherKeys.reduce((sum, k) => sum + weights[k], 0);

    const newWeights = { ...weights, [key]: newValue };

    if (otherTotal > 0) {
      otherKeys.forEach((k) => {
        newWeights[k] = Math.max(0, (weights[k] / otherTotal) * remaining);
      });
    }

    setLocalWeights(newWeights);
    
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    
    debounceRef.current = setTimeout(() => {
      setWeights(newWeights);
    }, 300);
  };

  const sliders = [
    { key: "time", label: "Time", color: "#3B82F6", icon: "⏱" },
    { key: "price", label: "Price", color: "#10B981", icon: "💰" },
    { key: "co2", label: "CO2", color: "#22C55E", icon: "🌱" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Cost Weights</span>
        <span className="text-xs text-slate-500 font-mono">
          Sum: {(localWeights.time + localWeights.price + localWeights.co2).toFixed(2)}
        </span>
      </div>
      {sliders.map(({ key, label, color, icon }) => (
        <div key={key} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor={`weight-${key}`} className="text-slate-300 flex items-center gap-1 cursor-pointer">
              <span className="transition-transform hover:scale-110 inline-block">{icon}</span> {label}
            </label>
            <span className="text-slate-400 font-mono">{localWeights[key].toFixed(2)}</span>
          </div>
          <div className="relative">
            <input
              id={`weight-${key}`}
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={localWeights[key]}
              onChange={(e) => handleChange(key, e.target.value)}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-slate-700 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              style={{ accentColor: color }}
              aria-label={`${label} weight: ${localWeights[key].toFixed(2)}`}
            />
            <div 
              className="absolute top-0 left-0 h-2 rounded-l-lg pointer-events-none transition-all"
              style={{ 
                width: `${localWeights[key] * 100}%`,
                background: `linear-gradient(to right, ${color}cc, ${color})`
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};