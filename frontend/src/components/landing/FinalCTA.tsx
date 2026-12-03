import React from 'react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { ArrowRight, Play } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Link } from 'react-router-dom';

export const FinalCTA: React.FC = () => {
  return (
    <section className="py-40 relative overflow-hidden bg-white">
      {/* Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-b from-light-cyan via-white to-light-cyan/30" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] bg-blue-slate/5 rounded-none blur-[120px] animate-pulse" />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-6 lg:px-8 text-center">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          className="animate-pulse"
        >
          <div className="w-6 h-6 bg-blue-slate rounded-none mx-auto mb-10 shadow-[0_0_30px_rgba(255,215,0,0.6)]" />
        </motion.div>

        <motion.h2 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-6xl lg:text-8xl xl:text-10xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-10 leading-[0.85]"
        >
          Ready&nbsp; <br />
          <span className="text-cool-steel/40 italic">To Transform</span>
          <br />
          Your&nbsp; <br />
          <span className="text-blue-slate">Workflow?</span>
        </motion.h2>

        <motion.p 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="text-xl lg:text-3xl font-medium text-text-secondary max-w-3xl mx-auto mb-16 leading-relaxed"
        >
          Join leading healthcare organizations using Enticlinx for structured clinical intelligence.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="flex flex-col sm:flex-row gap-8 justify-center items-center mb-24"
        >
          <Button size="lg" className="px-16 py-10 text-2xl bg-blue-slate text-cool-steel hover:bg-jet-black hover:text-white uppercase tracking-[0.2em] font-black shadow-2xl transition-all duration-500 group rounded-none">
            <Link to="/login" className="flex items-center gap-4">
              Initialize Trial
              <ArrowRight className="h-6 w-6 group-hover:translate-x-3 transition-transform" />
            </Link>
          </Button>
          <Button variant="outline" size="lg" className="px-16 py-10 text-2xl uppercase tracking-[0.2em] font-black border-4 border-cool-steel hover:border-blue-slate text-cool-steel transition-all rounded-none">
            <a href="#live-preview" className="flex items-center gap-4">
              Watch Demo
              <Play className="h-6 w-6" />
            </a>
          </Button>
        </motion.div>

        {/* Stats */}
        <motion.div 
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-16 pt-24 border-t-2 border-cool-steel"
        >
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-jet-black mb-2">
              2.4K+
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Clinical Sequences
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-cool-steel mb-2">
              99.2%
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              NER Precision
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-blue-slate mb-2">
              320ms
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Avg. Latency
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-jet-black mb-2">
              100%
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              HIPAA Compliant
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

