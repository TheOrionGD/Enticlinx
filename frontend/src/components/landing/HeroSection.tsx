import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { motion } from 'motion/react';

export const HeroSection: React.FC = () => {
  return (
    <section id="hero" className="min-h-screen flex items-center justify-center relative overflow-hidden py-24 lg:py-32">
      {/* Background elements */}
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-clinical-accent/5 rounded-full blur-3xl" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-teal-500/3 rounded-full blur-xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-violet-500/3 rounded-full blur-xl animate-pulse delay-1000" />
        <div className="absolute inset-0 scanline" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8 text-center lg:max-w-4xl">
        {/* Badges */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-wrap gap-2 justify-center mb-8"
        >
<span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-[0.2em] bg-clinical-accent/20 text-clinical-accent border border-clinical-accent/30">
            AI-Powered Clinical Intelligence
          </span>
<span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-[0.2em] bg-teal-500/20 text-teal-400 border border-teal-500/30">
            Enterprise Ready
          </span>
<span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-[0.2em] bg-violet-500/20 text-violet-400 border border-violet-500/30">
            ICD-11 Native
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h1 
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-6xl lg:text-8xl xl:text-9xl font-display font-black uppercase tracking-tight leading-none mb-8 bg-gradient-to-r from-ivory via-white to-clinical-accent/80 bg-clip-text text-transparent"
        >
          Clinical&nbsp;
          <span className="text-clinical-accent">Documentation</span>
          <br />
          <span className="text-5xl lg:text-7xl xl:text-8xl tracking-tight">
            Reimagined
          </span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="text-xl lg:text-2xl font-medium text-base-300/80 max-w-2xl mx-auto mb-12 leading-relaxed"
        >
          Transform unstructured clinical notes into structured, actionable medical intelligence 
          with medical-grade accuracy. Async workflows. Enterprise scale.
        </motion.p>

        {/* CTA */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col sm:flex-row gap-6 justify-center items-center mb-20"
        >
          <Link to="/login">
            <Button size="lg" className="px-12 py-8 text-lg uppercase tracking-wider font-bold shadow-2xl clinical-glow hover:shadow-[0_0_30px_rgba(75,106,142,0.3)] transition-all duration-300">
              Get Started
            </Button>
          </Link>
          <Button variant="ghost" size="lg" asChild className="px-12 py-8 text-lg uppercase tracking-wider font-bold border-2 border-base-800/50">
            <a href="#live-preview">Live Preview</a>
          </Button>
        </motion.div>

        {/* Visual demo */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6 }}
          className="max-w-4xl mx-auto relative"
        >
          {/* Mock clinical text -> structured */}
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left: Raw clinical note */}
            <div className="panel-clinical p-8 lg:p-12 rounded-2xl">
              <h3 className="text-lg font-bold uppercase tracking-wider text-clinical-accent mb-6 flex items-center gap-3">
                Raw Clinical Note
              </h3>
              <div className="bg-base-950/50 border border-base-800 p-6 rounded-xl prose prose-sm max-w-none">
                <p className="font-mono text-base-300 text-sm leading-relaxed mb-4">
                  Patient reports persistent headache 3/10 severity, frontal-temporal region.{' '}
                  <span className="text-clinical-amber bg-clinical-amber/10 px-1 rounded">Hypertension</span> managed 
                  with <span className="text-clinical-slate bg-clinical-slate/10 px-1 rounded">amlodipine 10mg QD</span>.
                  Surgical history includes <span className="text-clinical-teal bg-clinical-teal/10 px-1 rounded">appendectomy</span> 
                  2018. No known drug allergies.
                </p>
                <div className="mt-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-base-600">
                  <div className="h-2 w-2 bg-clinical-accent rounded-full animate-pulse" />
                  Job ID: ENEE-842AX-JB47K2 • Status: Completed
                </div>
              </div>
            </div>

            {/* Right: Structured output */}
            <div className="panel-clinical p-8 lg:p-12 rounded-2xl">
              <h3 className="text-lg font-bold uppercase tracking-wider text-teal-400 mb-6 flex items-center gap-3">
                Structured Output
              </h3>
              <div className="bg-base-950/50 border border-base-800 p-6 rounded-xl">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-clinical-rose rounded-full" />
                    <span className="font-mono text-xs uppercase tracking-wider text-clinical-rose font-bold">Diagnosis</span>
                    <span className="ml-auto text-xs text-clinical-rose font-bold">Hypertension</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-clinical-slate rounded-full" />
                    <span className="font-mono text-xs uppercase tracking-wider text-clinical-slate font-bold">Medication</span>
                    <span className="ml-auto text-xs text-clinical-slate font-bold">Amlodipine 10mg</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-clinical-teal rounded-full" />
                    <span className="font-mono text-xs uppercase tracking-wider text-clinical-teal font-bold">Procedure</span>
                    <span className="ml-auto text-xs text-clinical-teal font-bold">Appendectomy</span>
                  </div>
                </div>
                <div className="mt-8 pt-6 border-t border-base-800">
                  <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-wider text-base-600">
                    <span>Confidence Score</span>
                    <span className="text-clinical-accent">97.4%</span>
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
