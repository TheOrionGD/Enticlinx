import React from 'react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';

const steps = [
  {
    title: '1. Submit Clinical Note',
    description: 'Upload unstructured clinical documentation via secure API endpoint',
    icon: '📄',
    color: 'from-clinical-slate to-slate-500'
  },
  {
    title: '2. Job Orchestration',
    description: 'Async job ID issued. Redis queue management begins',
    icon: '⏳',
    color: 'from-clinical-amber to-amber-500'
  },
  {
    title: '3. NLP Pipeline',
    description: 'BioBERT + HAN models execute hierarchical entity extraction',
    icon: '🧠',
    color: 'from-clinical-accent to-blue-500'
  },
  {
    title: '4. ICD-11 Mapping',
    description: 'Semantic matching to international classification standards',
    icon: '🏷️',
    color: 'from-clinical-violet to-violet-500'
  },
  {
    title: '5. Structured Output',
    description: 'Results available via real-time polling or webhook',
    icon: '✅',
    color: 'from-clinical-teal to-teal-500'
  },
];

export const HowItWorks: React.FC = () => {
  return (
    <section id="how-it-works" className="py-32 lg:py-40 relative">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tight bg-gradient-to-r from-ivory to-clinical-accent bg-clip-text text-transparent mb-6">
            Precision Pipeline
          </h2>
          <p className="text-xl font-medium text-base-300/80 max-w-3xl mx-auto">
            Medical-grade accuracy through specialized AI models and enterprise architecture. 
            Every note processed with clinical precision.
          </p>
        </motion.div>

        <div className="relative">
          {/* Pipeline lines */}
          <div className="absolute left-1/2 -translate-x-1/2 top-32 lg:top-0 w-px h-[1200px] lg:h-[800px] bg-gradient-to-b from-clinical-accent/30 via-transparent to-clinical-accent/30 z-10" />
          <div className="absolute left-1/2 -translate-x-1/2 top-32 lg:top-0 w-1 h-[1200px] lg:h-[800px] bg-clinical-accent/10 z-0" />

          <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-0 items-center justify-items-center relative z-20">
            {steps.map((step, index) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 50, scale: 0.9 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                viewport={{ once: true }}
                className="group flex flex-col items-center text-center w-48 lg:w-auto"
              >
                {/* Step number ring */}
                <div className="relative">
                  <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-2xl bg-gradient-to-br from-base-900/50 to-base-800/50 border-2 border-base-700/50 backdrop-blur-sm shadow-2xl flex items-center justify-center mb-6 group-hover:border-clinical-accent/50 transition-all duration-500 group-hover:scale-110">
                      <div className={`w-12 h-12 lg:w-14 lg:h-14 rounded-xl bg-gradient-to-br ${step.color} flex items-center justify-center shadow-lg`}>
                        <span className="text-xl lg:text-2xl font-black">{step.icon}</span>
                      </div>
                  </div>
                  {/* Connection line */}
                  {index < steps.length - 1 && (
                    <div className="absolute top-1/2 right-0 w-20 lg:w-32 h-px bg-gradient-to-r from-transparent via-clinical-accent/30 to-transparent origin-left group-hover:scale-x-110 transition-all duration-700" />
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-xl lg:text-2xl font-display font-bold uppercase tracking-tight text-ivory group-hover:text-clinical-accent transition-colors">
                    {step.title}
                  </h3>
                  <p className="text-sm lg:text-base text-base-400 leading-relaxed max-w-md mx-auto">
                    {step.description}
                  </p>
                </div>

                {/* Glow pulse for active step */}
                <motion.div 
                  className="absolute inset-0 rounded-2xl bg-clinical-accent/5 blur-xl -z-10 opacity-0 group-hover:opacity-100"
                  animate={{ 
                    scale: [1, 1.1, 1],
                    opacity: [0, 0.3, 0]
                  }}
                  transition={{ 
                    duration: 2,
                    repeat: Infinity 
                  }}
                />
              </motion.div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-24"
        >
          <Button size="lg" className="px-12 py-8 text-lg uppercase tracking-wider font-bold shadow-2xl clinical-glow">
            <a href="#live-preview">See It Live</a>
          </Button>
        </motion.div>
      </div>
    </section>
  );
};
