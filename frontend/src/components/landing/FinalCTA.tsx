import React, { Link as ReactLink } from 'react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { ArrowRight, Play } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Link } from 'react-router-dom';

export const FinalCTA: React.FC = () => {
  return (
    <section className="py-32 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-b from-clinical-accent/5 via-transparent to-teal-500/5" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-clinical-accent/2 rounded-full blur-3xl animate-pulse" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-6 lg:px-8 text-center">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          className="animate-pulse"
        >
          <div className="w-4 h-4 bg-clinical-accent rounded-full mx-auto mb-8 clinical-glow" style={{ boxShadow: '0 0 20px rgba(75,106,142,0.5)' }} />
        </motion.div>

        <motion.h2 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-6xl lg:text-8xl xl:text-9xl font-display font-black uppercase tracking-tight bg-gradient-to-r from-ivory via-white to-clinical-accent/80 bg-clip-text text-transparent mb-8"
        >
          Ready&nbsp;
          <span className="text-clinical-accent">To Transform</span>
          <br />
          Your&nbsp;
          <span className="text-teal-400">Workflow?</span>
        </motion.h2>

        <motion.p 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="text-xl lg:text-2xl font-medium text-base-300/90 max-w-2xl mx-auto mb-12 leading-relaxed"
        >
          Join leading healthcare organizations using EntityEase for structured clinical intelligence.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="flex flex-col sm:flex-row gap-6 justify-center items-center mb-12"
        >
          <Button size="lg" className="px-12 py-8 text-xl uppercase tracking-wider font-bold shadow-2xl clinical-glow hover:shadow-[0_0_40px_rgba(75,106,142,0.4)] transition-all duration-500 group">
            <Link to="/login" className="flex items-center gap-3">
              Initialize Free Trial
              <ArrowRight className="h-5 w-5 group-hover:translate-x-2 transition-transform" />
            </Link>
          </Button>
          <Button variant="ghost" size="lg" className="px-12 py-8 text-xl uppercase tracking-wider font-bold border-2 border-base-800/50 hover:bg-clinical-accent/5">
            <a href="#live-preview" className="flex items-center gap-3">
              Watch Demo
              <Play className="h-5 w-5" />
            </a>
          </Button>
        </motion.div>

        {/* Stats */}
        <motion.div 
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12 pt-16 border-t border-base-800/30"
        >
          <div>
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-clinical-accent mb-2">
              2M
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Clinical Docs
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-teal-400 mb-2">
              99.2%
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Accuracy
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-emerald-400 mb-2">
              10K+
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Docs / Day
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-violet-400 mb-2">
              Live
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Deployments
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
