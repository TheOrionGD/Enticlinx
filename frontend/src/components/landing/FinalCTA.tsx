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
        <div className="absolute inset-0 bg-gradient-to-b from-silver-light via-white to-silver-light/30" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] bg-gold-medium/5 rounded-none blur-[120px] animate-pulse" />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-6 lg:px-8 text-center">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          className="animate-pulse"
        >
          <div className="w-6 h-6 bg-gold-medium rounded-none mx-auto mb-10 shadow-[0_0_30px_rgba(255,215,0,0.6)]" />
        </motion.div>

        <motion.h2 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-6xl lg:text-8xl xl:text-10xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-gold-dark via-gold-medium to-gold-dark bg-clip-text text-transparent mb-10 leading-[0.85]"
        >
          Ready&nbsp; <br />
          <span className="text-silver-dark/40 italic">To Transform</span>
          <br />
          Your&nbsp; <br />
          <span className="text-gold-medium">Workflow?</span>
        </motion.h2>

        <motion.p 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="text-xl lg:text-3xl font-medium text-text-secondary max-w-3xl mx-auto mb-16 leading-relaxed"
        >
          Join leading healthcare organizations using EntityEase for structured clinical intelligence.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="flex flex-col sm:flex-row gap-8 justify-center items-center mb-24"
        >
          <Button size="lg" className="px-16 py-10 text-2xl bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-white uppercase tracking-[0.2em] font-black shadow-2xl transition-all duration-500 group rounded-none">
            <Link to="/login" className="flex items-center gap-4">
              Initialize Trial
              <ArrowRight className="h-6 w-6 group-hover:translate-x-3 transition-transform" />
            </Link>
          </Button>
          <Button variant="outline" size="lg" className="px-16 py-10 text-2xl uppercase tracking-[0.2em] font-black border-4 border-silver-medium hover:border-gold-medium text-silver-dark transition-all rounded-none">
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
          className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-16 pt-24 border-t-2 border-silver-medium"
        >
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-gold-dark mb-2">
              ZERO-JWT
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Session Security
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-silver-dark mb-2">
              ICD-11
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Native Mapping
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-gold-medium mb-2">
              ASYNC
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Worker Scaling
            </div>
          </div>
          <div>
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tighter text-gold-dark mb-2">
              MONGO
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Native Clinical RBAC
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

