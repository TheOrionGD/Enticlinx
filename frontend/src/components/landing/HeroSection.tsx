import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { motion } from 'motion/react';

export const HeroSection: React.FC = () => {
  return (
    <section id="hero" className="min-h-screen flex items-center justify-center relative overflow-hidden py-24 lg:py-32 bg-silver-light">
      {/* Background elements */}
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gold-medium/5 rounded-full blur-3xl" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gold-light/20 rounded-full blur-xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-silver-medium/10 rounded-full blur-xl animate-pulse delay-1000" />
        <div className="absolute inset-0 scanline opacity-20" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8 text-center">
        {/* Badges */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-wrap gap-2 justify-center mb-10"
        >
          <span className="inline-flex items-center px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-[0.25em] bg-gold-medium/10 text-gold-dark border border-gold-medium/30 shadow-sm">
            AI-Powered Clinical Intelligence
          </span>
          <span className="inline-flex items-center px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-[0.25em] bg-silver-medium/10 text-silver-dark border border-silver-medium/30">
            Enterprise Ready
          </span>
          <span className="inline-flex items-center px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-[0.25em] bg-gold-dark/10 text-gold-dark border border-gold-dark/20">
            ICD-11 Native
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h1 
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-6xl lg:text-8xl xl:text-9xl font-display font-black uppercase tracking-tighter leading-[0.9] mb-10 bg-gradient-to-br from-gold-dark via-gold-medium to-gold-dark bg-clip-text text-transparent drop-shadow-sm"
        >
          Clinical&nbsp;<br />
          <span className="text-gold-dark">Documentation</span>
          <br />
          <span className="text-4xl lg:text-6xl xl:text-7xl tracking-[0.1em] font-light text-silver-dark opacity-80">
            Reimagined
          </span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="text-xl lg:text-2xl font-medium text-text-secondary max-w-2xl mx-auto mb-14 leading-relaxed tracking-tight text-center"
        >
          Transform unstructured clinical notes into structured, actionable medical intelligence 
          with medical-grade accuracy. Async workflows. Enterprise scale.
        </motion.p>

        {/* CTA */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col sm:flex-row gap-6 justify-center items-center mb-24"
        >
          <Link to="/login">
            <Button size="lg" className="px-14 py-8 text-lg bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-white uppercase tracking-widest font-black shadow-xl transition-all duration-300 active:scale-95">
              Get Started
            </Button>
          </Link>
          <Button variant="outline" size="lg" className="px-14 py-8 text-lg uppercase tracking-widest font-black border-2 border-silver-medium text-silver-dark hover:border-gold-medium hover:text-gold-dark transition-all">
            <a href="#live-preview">Live Preview</a>
          </Button>
        </motion.div>

        {/* Visual demo */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6 }}
          className="max-w-5xl mx-auto relative px-4"
        >
          {/* Mock clinical text -> structured */}
          <div className="grid lg:grid-cols-2 gap-8 items-stretch text-left">
            {/* Left: Raw clinical note */}
            <div className="bg-white border border-silver-medium p-8 lg:p-10 rounded-none shadow-lg border-t-2 border-t-gold-medium/30 transition-transform hover:-translate-y-1">
              <h3 className="text-sm font-black uppercase tracking-[0.25em] text-gold-dark mb-8 flex items-center gap-3">
                <div className="w-4 h-[2px] bg-gold-medium" />
                Raw Clinical Note
              </h3>
              <div className="bg-silver-light/50 border border-silver-light p-6 rounded-none">
                <p className="font-mono text-text-secondary text-sm leading-relaxed mb-4">
                  Patient reports persistent headache 3/10 severity, frontal-temporal region.{' '}
                  <span className="text-red-700 bg-red-50 px-1 font-bold">Hypertension</span> managed 
                  with <span className="text-gold-dark bg-gold-light px-1 font-bold">amlodipine 10mg QD</span>.
                  Surgical history includes <span className="text-silver-dark bg-silver-light px-1 font-bold border border-silver-medium/30">appendectomy</span> 
                  2018. No known drug allergies.
                </p>
                <div className="mt-8 pt-6 border-t border-silver-medium/30 flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-silver-dark">
                  <div className="h-2 w-2 bg-gold-medium rounded-full animate-pulse shadow-[0_0_8px_rgba(255,215,0,0.6)]" />
                  Job ID: ENEE-842AX-JB47K2 • Status: Completed
                </div>
              </div>
            </div>

            {/* Right: Structured output */}
            <div className="bg-white border border-silver-medium p-8 lg:p-10 rounded-none shadow-lg border-t-2 border-t-gold-medium/30 transition-transform hover:-translate-y-1">
              <h3 className="text-sm font-black uppercase tracking-[0.25em] text-gold-dark mb-8 flex items-center gap-3">
                <div className="w-4 h-[2px] bg-gold-medium" />
                Structured Intelligence
              </h3>
              <div className="bg-silver-light/50 border border-silver-light p-6 rounded-none h-full">
                <div className="space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                    <span className="font-mono text-[10px] uppercase tracking-wider text-red-700 font-black">Diagnosis</span>
                    <span className="ml-auto text-xs text-text-primary font-black uppercase tracking-tight">Hypertension</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-1.5 h-1.5 bg-gold-dark rounded-full" />
                    <span className="font-mono text-[10px] uppercase tracking-wider text-gold-dark font-black">Medication</span>
                    <span className="ml-auto text-xs text-text-primary font-black uppercase tracking-tight">Amlodipine 10mg</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-1.5 h-1.5 bg-silver-dark rounded-full" />
                    <span className="font-mono text-[10px] uppercase tracking-wider text-silver-dark font-black">Procedure</span>
                    <span className="ml-auto text-xs text-text-primary font-black uppercase tracking-tight">Appendectomy</span>
                  </div>
                </div>
                <div className="mt-12 pt-6 border-t border-silver-medium/30">
                  <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-[0.2em] text-silver-dark">
                    <span>Precision Engine</span>
                    <span className="text-gold-dark bg-gold-medium/10 px-2 py-0.5">97.4% CONF</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

