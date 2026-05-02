import React from 'react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { Server, Database, Brain, Layers } from 'lucide-react';

export const ArchitectureHighlight: React.FC = () => {
  return (
    <section id="architecture" className="py-32 relative overflow-hidden bg-white border-b border-silver-medium">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-gold-dark via-gold-medium to-gold-dark bg-clip-text text-transparent mb-6">
            Zero-Illusion Architecture
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-3xl mx-auto leading-relaxed">
            Data-driven. Noise-free. Built for the future of clinical intelligence.
          </p>
        </motion.div>

        {/* Architecture diagram */}
        <motion.svg 
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          viewBox="0 0 1200 800"
          className="w-full h-auto max-h-[600px] mx-auto filter drop-shadow-2xl"
        >
          {/* Background grid */}
          <defs>
            <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
              <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#c0c0c0" strokeOpacity="0.2" strokeWidth="1"/>
            </pattern>
            <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#b8860b" />
              <stop offset="100%" stopColor="#ffd700" />
            </linearGradient>
            <linearGradient id="silverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8c8c8c" />
              <stop offset="100%" stopColor="#f5f5f5" />
            </linearGradient>
          </defs>
          <rect width="1200" height="800" fill="url(#grid)" opacity="0.5" />

          {/* Frontend */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0 }}>
            <rect x="400" y="50" width="400" height="100" rx="0" fill="#f5f5f5" stroke="#b8860b" strokeWidth="2"/>
            <text x="600" y="105" textAnchor="middle" fontSize="22" fontWeight="900" fill="#333333" fontFamily="Inter, sans-serif" className="uppercase tracking-tighter">React + Zustand</text>
            <text x="600" y="125" textAnchor="middle" fontSize="14" fontWeight="600" fill="#666666" fontFamily="Inter, sans-serif" className="uppercase tracking-widest">Real-time UI</text>
          </motion.g>

          {/* FastAPI */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }}>
            <rect x="350" y="200" width="500" height="80" rx="0" fill="#ffffff" stroke="#ffd700" strokeWidth="4"/>
            <text x="600" y="240" textAnchor="middle" fontSize="20" fontWeight="900" fill="#333333" fontFamily="Inter, sans-serif" className="uppercase tracking-tighter">FastAPI Core</text>
            <text x="600" y="260" textAnchor="middle" fontSize="14" fontWeight="600" fill="#b8860b" fontFamily="Inter, sans-serif" className="uppercase tracking-widest font-black">REST + WebSocket</text>
          </motion.g>

          {/* Redis */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
            <rect x="500" y="320" width="200" height="60" rx="0" fill="url(#goldGrad)" stroke="#b8860b" strokeWidth="2"/>
            <text x="600" y="350" textAnchor="middle" fontSize="16" fontWeight="900" fill="#ffffff" fontFamily="Inter, sans-serif" className="uppercase tracking-tight">Redis</text>
            <text x="600" y="365" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff" fontFamily="Inter, sans-serif" className="uppercase tracking-widest opacity-80">Queue + Cache</text>
          </motion.g>

          {/* Celery */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
            <rect x="300" y="420" width="300" height="60" rx="0" fill="#f5f5f5" stroke="#8c8c8c" strokeWidth="2"/>
            <text x="450" y="450" textAnchor="middle" fontSize="16" fontWeight="900" fill="#333333" fontFamily="Inter, sans-serif" className="uppercase tracking-tight">Celery Workers</text>
            <text x="450" y="465" textAnchor="middle" fontSize="10" fontWeight="700" fill="#666666" fontFamily="Inter, sans-serif" className="uppercase tracking-widest">Distributed Tasks</text>
          </motion.g>

          {/* ML Core */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }}>
            <rect x="550" y="520" width="100" height="60" rx="0" fill="#b8860b" stroke="#ffd700" strokeWidth="2"/>
            <text x="600" y="545" textAnchor="middle" fontSize="14" fontWeight="900" fill="#ffffff" fontFamily="Inter, sans-serif" className="uppercase tracking-tight">Transformer</text>
            <text x="600" y="560" textAnchor="middle" fontSize="8" fontWeight="700" fill="#ffffff" fontFamily="Inter, sans-serif" className="uppercase tracking-widest">HAN Sentence Analysis</text>
          </motion.g>

          {/* MongoDB */}
          <motion.g initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }}>
            <rect x="450" y="620" width="300" height="60" rx="0" fill="#ffffff" stroke="#c0c0c0" strokeWidth="2"/>
            <text x="600" y="650" textAnchor="middle" fontSize="16" fontWeight="900" fill="#333333" fontFamily="Inter, sans-serif" className="uppercase tracking-tight">MongoDB (Clinical Truth)</text>
            <text x="600" y="665" textAnchor="middle" fontSize="12" fontWeight="700" fill="#b8860b" fontFamily="Inter, sans-serif" className="uppercase tracking-widest">Dynamic ICD-11 & Rules</text>
          </motion.g>

          {/* Connection arrows */}
          <motion.g initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.6, duration: 2 }}>
            <path d="M 600 150 Q 600 180 600 200" fill="none" stroke="#b8860b" strokeWidth="3" markerEnd="url(#arrowhead)"/>
            <path d="M 600 280 Q 600 310 600 320" fill="none" stroke="#ffd700" strokeWidth="3"/>
            <path d="M 600 380 Q 600 410 600 420" fill="none" stroke="#b8860b" strokeWidth="3"/>
            <path d="M 600 480 L 600 520" fill="none" stroke="#8c8c8c" strokeWidth="3"/>
            <path d="M 600 580 L 600 620" fill="none" stroke="#ffd700" strokeWidth="3"/>
          </motion.g>

          {/* Glow effects */}
          <motion.circle cx="600" cy="100" r="80" fill="none" stroke="#ffd700" strokeWidth="4" opacity="0.1" pathLength="0.3">
            <animate attributeName="r" values="80;100;80" dur="4s" repeatCount="indefinite"/>
          </motion.circle>
        </motion.svg>

        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-24"
        >
          <p className="text-lg font-medium text-text-secondary max-w-2xl mx-auto mb-12 leading-relaxed">
            Zero static data. Zero console noise. Pure data-driven intelligence served dynamically from your clinical cloud.
          </p>
          <Button size="lg" className="px-14 py-8 text-lg bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-white uppercase tracking-widest font-black shadow-xl transition-all">
            <a href="#live-preview">Watch It Work</a>
          </Button>
        </motion.div>
      </div>
    </section>
  );
};

