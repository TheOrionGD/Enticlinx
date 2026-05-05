import React from 'react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';

const steps = [
  {
    title: '1. Clinical Ingestion',
    description: 'Nurses or staff submit raw clinical narratives via secure, session-authorized input portals.',
    icon: '📄',
    color: 'from-indigo-500 to-purple-600'
  },
  {
    title: '2. HAN-Based Extraction',
    description: 'Real-time processing via HAN-based neural models and Groq to extract structured clinical intelligence.',
    icon: '🧠',
    color: 'from-purple-600 to-indigo-500'
  },
  {
    title: '3. Physician Review',
    description: 'Doctors validate structured insights and interact with the AI Reasoning Engine for clarification.',
    icon: '🩺',
    color: 'from-indigo-400 to-indigo-600'
  },
  {
    title: '4. Compliance Audit',
    description: 'Auditors perform final QA on validated records ensuring absolute billing and legal precision.',
    icon: '⚖️',
    color: 'from-slate-700 to-slate-900'
  },
  {
    title: '5. Finalized Release',
    description: 'Audit-ready records are committed to the secure clinical registry and synchronized across roles.',
    icon: '✅',
    color: 'from-emerald-500 to-teal-600'
  },
];

export const HowItWorks: React.FC = () => {
  return (
    <section id="how-it-works" className="py-32 lg:py-40 relative bg-white border-y border-cool-steel">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Precision Pipeline
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-3xl mx-auto leading-relaxed">
            Medical-grade accuracy through specialized AI models and enterprise architecture. 
            Every note processed with clinical precision.
          </p>
        </motion.div>

        <div className="relative">
          {/* Pipeline lines */}
          <div className="absolute left-1/2 -translate-x-1/2 top-32 lg:top-0 w-px h-[1200px] lg:h-[800px] bg-gradient-to-b from-blue-slate/30 via-transparent to-blue-slate/30 z-10" />
          <div className="absolute left-1/2 -translate-x-1/2 top-32 lg:top-0 w-1 h-[1200px] lg:h-[800px] bg-blue-slate/10 z-0" />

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
                  <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-none bg-white border border-cool-steel backdrop-blur-sm shadow-xl flex items-center justify-center mb-8 group-hover:border-blue-slate transition-all duration-500 group-hover:scale-110 shadow-blue-slate/5">
                      <div className={`w-12 h-12 lg:w-14 lg:h-14 rounded-none bg-gradient-to-br ${step.color} flex items-center justify-center shadow-lg border border-white/20`}>
                        <span className="text-xl lg:text-2xl font-black">{step.icon}</span>
                      </div>
                  </div>
                  {/* Connection line */}
                  {index < steps.length - 1 && (
                    <div className="absolute top-1/2 right-0 w-20 lg:w-32 h-px bg-gradient-to-r from-transparent via-blue-slate/40 to-transparent origin-left group-hover:scale-x-110 transition-all duration-700" />
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl lg:text-2xl font-display font-black uppercase tracking-tight text-text-primary group-hover:text-jet-black transition-colors">
                    {step.title}
                  </h3>
                  <p className="text-sm lg:text-base text-text-secondary leading-relaxed max-w-md mx-auto font-medium">
                    {step.description}
                  </p>
                </div>

                {/* Glow pulse for active step */}
                <motion.div 
                  className="absolute inset-0 rounded-none bg-blue-slate/5 blur-xl -z-10 opacity-0 group-hover:opacity-100"
                  animate={{ 
                    scale: [1, 1.2, 1],
                    opacity: [0, 0.4, 0]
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
          <Button size="lg" className="px-14 py-8 text-lg bg-blue-slate text-cool-steel hover:bg-jet-black hover:text-white uppercase tracking-widest font-black shadow-xl transition-all">
            <a href="#live-preview">See It Live</a>
          </Button>
        </motion.div>
      </div>
    </section>
  );
};

