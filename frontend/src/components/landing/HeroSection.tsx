import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { motion } from 'motion/react';

export const HeroSection: React.FC = () => {
  return (
    <section id="hero" className="min-h-screen flex items-center justify-center relative overflow-hidden py-24 lg:py-32 bg-light-cyan">
      {/* Background elements */}
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-slate/5 rounded-full blur-3xl" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-light-blue/20 rounded-full blur-xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-cool-steel/10 rounded-full blur-xl animate-pulse delay-1000" />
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
          <span className="inline-flex items-center px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-[0.25em] bg-blue-slate/10 text-jet-black border border-blue-slate/30 shadow-sm">
            AI-Powered Clinical Intelligence
          </span>
          <span className="inline-flex items-center px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-[0.25em] bg-cool-steel/10 text-cool-steel border border-cool-steel/30">
            Enterprise Ready
          </span>
          <span className="inline-flex items-center px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-[0.25em] bg-jet-black/10 text-jet-black border border-jet-black/20">
            ICD-11 Native
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h1 
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-6xl lg:text-8xl xl:text-9xl font-display font-black uppercase tracking-tighter leading-[0.9] mb-10 bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent drop-shadow-sm"
        >
          EntityEase&nbsp;<br />
          <span className="text-jet-black">HAN Based Extraction</span>
          <br />
          <span className="text-4xl lg:text-6xl xl:text-7xl tracking-[0.1em] font-light text-cool-steel opacity-80">
            Clinical Framework
          </span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="text-xl lg:text-2xl font-medium text-text-secondary max-w-2xl mx-auto mb-14 leading-relaxed tracking-tight text-center"
        >
          A production-grade <strong>HAN-based Clinical Entity Extraction Framework</strong>. 
          Transform unstructured narratives into structured medical intelligence 
          with deterministic BioBERT-HAN analysis and semantic ICD-11 mapping. 
        </motion.p>

        {/* CTA */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col sm:flex-row gap-6 justify-center items-center mb-16"
        >
          <Link to="/login">
            <Button size="lg" className="px-14 py-8 text-lg bg-blue-slate text-cool-steel hover:bg-jet-black hover:text-white uppercase tracking-widest font-black shadow-xl transition-all duration-300 active:scale-95">
              Launch Console
            </Button>
          </Link>
          <Button variant="outline" size="lg" className="px-14 py-8 text-lg uppercase tracking-widest font-black border-2 border-cool-steel text-cool-steel hover:border-blue-slate hover:text-jet-black transition-all">
            <a href="#live-preview">Watch Demo</a>
          </Button>
        </motion.div>

        {/* Real-time Stats Ticker */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="flex flex-wrap justify-center gap-12 mb-24 border-y border-blue-slate/10 py-10"
        >
          <div className="text-center">
            <p className="text-4xl font-display font-black text-jet-black">2.4K+</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-cool-steel mt-2">Clinical Sequences</p>
          </div>
          <div className="w-px h-12 bg-cool-steel/20 hidden md:block" />
          <div className="text-center">
            <p className="text-4xl font-display font-black text-blue-slate">99.2%</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-cool-steel mt-2">NER Precision</p>
          </div>
          <div className="w-px h-12 bg-cool-steel/20 hidden md:block" />
          <div className="text-center">
            <p className="text-4xl font-display font-black text-jet-black">320ms</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-cool-steel mt-2">Avg. Latency</p>
          </div>
          <div className="w-px h-12 bg-cool-steel/20 hidden md:block" />
          <div className="text-center">
            <p className="text-4xl font-display font-black text-success-green">100%</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-cool-steel mt-2">HIPAA Compliance</p>
          </div>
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
            <div className="bg-white border border-cool-steel p-8 lg:p-10 rounded-none shadow-lg border-t-2 border-t-blue-slate/30 transition-transform hover:-translate-y-1">
              <h3 className="text-sm font-black uppercase tracking-[0.25em] text-jet-black mb-8 flex items-center gap-3">
                <div className="w-4 h-[2px] bg-blue-slate" />
                Input: Clinical Narrative
              </h3>
              <div className="bg-light-cyan/50 border border-light-cyan p-6 rounded-none">
                <p className="font-mono text-text-secondary text-sm leading-relaxed mb-4">
                  Patient presents with <span className="text-red-700 bg-red-50 px-1 font-bold">acute bronchitis</span>. 
                  Prescribed <span className="text-jet-black bg-light-blue px-1 font-bold">azithromycin 500mg</span> for 5 days. 
                  History of <span className="text-cool-steel bg-light-cyan px-1 font-bold border border-cool-steel/30">type 2 diabetes</span> managed with metformin.
                </p>
                <div className="mt-8 pt-6 border-t border-cool-steel/30 flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-cool-steel">
                  <div className="h-2 w-2 bg-blue-slate rounded-full animate-pulse shadow-[0_0_8px_rgba(255,215,0,0.6)]" />
                  ASYNC PIPELINE ACTIVE • QUEUE: REDIS-01
                </div>
              </div>
            </div>

            {/* Right: Structured output */}
            <div className="bg-white border border-cool-steel p-8 lg:p-10 rounded-none shadow-lg border-t-2 border-t-blue-slate/30 transition-transform hover:-translate-y-1">
              <h3 className="text-sm font-black uppercase tracking-[0.25em] text-jet-black mb-8 flex items-center gap-3">
                <div className="w-4 h-[2px] bg-blue-slate" />
                Output: Entity Graph
              </h3>
              <div className="bg-light-cyan/50 border border-light-cyan p-6 rounded-none h-full">
                <div className="space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                    <span className="font-mono text-[10px] uppercase tracking-wider text-red-700 font-black">Diagnosis</span>
                    <span className="ml-auto text-xs text-text-primary font-black uppercase tracking-tight">Bronchitis (J20.9)</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-1.5 h-1.5 bg-jet-black rounded-full" />
                    <span className="font-mono text-[10px] uppercase tracking-wider text-jet-black font-black">Medication</span>
                    <span className="ml-auto text-xs text-text-primary font-black uppercase tracking-tight">Azithromycin 500mg</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-1.5 h-1.5 bg-cool-steel rounded-full" />
                    <span className="font-mono text-[10px] uppercase tracking-wider text-cool-steel font-black">Condition</span>
                    <span className="ml-auto text-xs text-text-primary font-black uppercase tracking-tight">Diabetes (E11.9)</span>
                  </div>
                </div>
                <div className="mt-12 pt-6 border-t border-cool-steel/30">
                  <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-[0.2em] text-cool-steel">
                    <span>Semantic Engine</span>
                    <span className="text-jet-black bg-blue-slate/10 px-2 py-0.5">ICD-11 VERIFIED</span>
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

