import { motion } from "framer-motion";

const About = () => {
  return (
    <div className="h-full w-full overflow-y-auto bg-slate-900 p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto"
      >
        <h1 className="text-3xl font-bold text-white mb-6">About Green Transit Router</h1>
        
        <div className="space-y-6 text-slate-300">
          <p>
            Green Transit Router is an AI-powered public transit routing system designed for 
            Algiers, Algeria. It helps users find optimal routes combining walking, bus, tram, 
            and metro modes.
          </p>

          <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700">
            <h2 className="text-xl font-semibold text-white mb-3">Features</h2>
            <ul className="space-y-2">
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                Multi-modal routing (Walk, Bus, Tram, Train)
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                Multiple search algorithms (A*, Bidirectional BFS)
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                Customizable cost weights (Time, Price, CO2)
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                Interactive map visualization
              </li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700">
            <h2 className="text-xl font-semibold text-white mb-3">Technologies</h2>
            <div className="flex flex-wrap gap-2">
              {["Python", "NetworkX", "Flask", "React", "Leaflet", "Tailwind CSS"].map((tech) => (
                <span key={tech} className="px-3 py-1 rounded-full bg-slate-700 text-sm">
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default About;