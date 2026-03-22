import React from 'react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { Server, Database, Brain, Layers } from 'lucide-react';

export const ArchitectureHighlight: React.FC = () => {
  return (
    <section id="architecture" className="py-32 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tight bg-gradient-to-r from-ivory via-slate-200 to-clinical-accent bg-clip-text text-transparent mb-6">
            Distributed Architecture
          </h2>
          <p className="text-xl font-medium text-base-300/80 max-w-3xl mx-auto">
            Scalable, resilient, built for healthcare volume.
          </p>
        </motion.div>

        {/* Architecture diagram */}
        <motion.svg 
          initial={{ opacity: 0, scale: 0.8 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          viewBox="0 0 1200 800"
          className="w-full h-auto max-h-[600px] mx-auto"
        >
          {/* Background grid */}
          <defs>
            <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
              <path d="M 100 0 L 0 0 0 100" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1"/>
            </pattern>
          </defs>
          <rect width="1200" height="800" fill="url(#grid)" opacity="0.05" />

          {/* Frontend */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0 }}>
            <rect x="400" y="50" width="400" height="100" rx="12" fill="#1c1c1e" stroke="#4b6a8e" strokeWidth="3"/>
            <text x="600" y="105" textAnchor="middle" fontSize="20" fontWeight="700" fill="#e5e5e0" fontFamily="monospace">React + Zustand</text>
            <text x="600" y="125" textAnchor="middle" fontSize="14" fill="#7c7c76" fontFamily="monospace">Real-time UI</text>
          </motion.g>

          {/* FastAPI */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }}>
            <rect x="350" y="200" width="500" height="80" rx="12" fill="#2c2c2e" stroke="#4b8e85" strokeWidth="3"/>
            <text x="600" y="240" textAnchor="middle" fontSize="18" fontWeight="700" fill="#e5e5e0" fontFamily="monospace">FastAPI</text>
            <text x="600" y="260" textAnchor="middle" fontSize="14" fill="#7c7c76" fontFamily="monospace">REST + WebSocket</text>
          </motion.g>

          {/* Redis */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
            <rect x="500" y="320" width="200" height="60" rx="12" fill="#f59e0b" stroke="#d97706" strokeWidth="3"/>
            <text x="600" y="350" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1f2937" fontFamily="monospace">Redis</text>
            <text x="600" y="365" textAnchor="middle" fontSize="12" fill="#4b5563" fontFamily="monospace">Queue + Cache</text>
          </motion.g>

          {/* Celery */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
            <rect x="300" y="420" width="300" height="60" rx="12" fill="#10b981" stroke="#059669" strokeWidth="3"/>
            <text x="450" y="450" textAnchor="middle" fontSize="16" fontWeight="700" fill="#111827" fontFamily="monospace">Celery Workers</text>
            <text x="450" y="465" textAnchor="middle" fontSize="12" fill="#4b5563" fontFamily="monospace">Distributed Tasks</text>
          </motion.g>

          {/* ML Core */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }}>
            <rect x="550" y="520" width="100" height="60" rx="12" fill="#8b5cf6" stroke="#7c3aed" strokeWidth="3"/>
            <text x="600" y="550" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fefefe" fontFamily="monospace">BioBERT</text>
            <text x="600" y="565" textAnchor="middle" fontSize="10" fill="#f3e8ff" fontFamily="monospace">HAN Models</text>
          </motion.g>

          {/* MongoDB */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }}>
            <rect x="450" y="620" width="300" height="60" rx="12" fill="#3b82f6" stroke="#2563eb" strokeWidth="3"/>
            <text x="600" y="650" textAnchor="middle" fontSize="16" fontWeight="700" fill="#eff6ff" fontFamily="monospace">MongoDB</text>
            <text x="600" y="665" textAnchor="middle" fontSize="12" fill="#bfdbfe" fontFamily="monospace">Structured Results</text>
          </motion.g>

          {/* Connection arrows */}
          <motion.g initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.6, duration: 2 }}>
            <path d="M 600 150 Q 600 180 600 200" fill="none" stroke="#4b6a8e" strokeWidth="4" strokeLinecap="round"/>
            <path d="M 600 280 Q 600 310 600 320" fill="none" stroke="#4b8e85" strokeWidth="4" strokeLinecap="round"/>
            <path d="M 600 380 Q 600 410 600 420" fill="none" stroke="#d97706" strokeWidth="4" strokeLinecap="round"/>
            <path d="M 600 480 Q 575 510 600 520" fill="none" stroke="#059669" strokeWidth="4" strokeLinecap="round"/>
            <path d="M 600 580 Q 600 610 600 620" fill="none" stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/>
          </motion.g>

          {/* Glow effects */}
          <motion.circle cx="600" cy="100" r="80" fill="none" stroke="#4b6a8e" strokeWidth="8" opacity="0.3" pathLength="0.3">
            <animate attributeName="r" values="80;90;80" dur="3s" repeatCount="indefinite"/>
          </motion.circle>
          <motion.circle cx="600" cy="250" r="60" fill="none" stroke="#4b8e85" strokeWidth="6" opacity="0.2" pathLength="0.3">
            <animate attributeName="r" values="60;70;60" dur="3s" repeatCount="indefinite" begin="0.3s"/>
          </motion.circle>
          <motion.circle cx="600" cy="350" r="50" fill="none" stroke="#f59e0b" strokeWidth="6" opacity="0.3" pathLength="0.5">
            <animate attributeName="r" values="50;60;50" dur="2s" repeatCount="indefinite" begin="0.6s"/>
          </motion.circle>
        </motion.svg>

        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-24"
        >
          <p className="text-lg font-medium text-base-400 max-w-2xl mx-auto mb-12">
            Every layer optimized for clinical volume. Zero cold starts. Instant scaling.
          </p>
          <Button size="lg" className="uppercase tracking-wider font-bold" asChild>
            <a href="#live-preview">Watch It Work</a>
          </Button>
        </motion.div>
      </div>
    </section>
  );
};
