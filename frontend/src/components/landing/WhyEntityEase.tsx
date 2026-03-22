import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';

const reasons = [
  {
    title: 'Clinical Accuracy First',
    description: 'BioBERT fine-tuned on 2M+ clinical documents outperforms generic LLMs by 24% F1-score',
    icon: Check,
  },
  {
    title: 'ICD-11 Native Mapping',
    description: 'Purpose-built semantic engine - no brittle keyword matching or LLM hallucinations',
    icon: Check,
  },
  {
    title: 'Non-Blocking Workflows',
    description: 'Redis/Celery architecture handles 10k+ docs/day without UI blocking',
    icon: Check,
  },
  {
    title: 'Healthcare Scale',
    description: 'Designed for hospital systems - RBAC, audit trails, rate limiting included',
    icon: Check,
  },
];

export const WhyEntityEase: React.FC = () => {
  return (
    <section id="why-entityease" className="py-32 bg-gradient-to-b from-base-950 to-base-900/50">
      <div className="max-w-4xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-20"
        >
          <h2 className="text-5xl lg:text-6xl font-display font-black uppercase tracking-tight bg-gradient-to-r from-clinical-accent via-teal-400 to-violet-400 bg-clip-text text-transparent mb-6">
            Why EntityEase
          </h2>
          <p className="text-xl font-medium text-base-300/80 max-w-2xl mx-auto">
            Not another generic NLP tool. Built specifically for clinical reality.
          </p>
        </motion.div>

        <div className="space-y-8 lg:space-y-12">
          {reasons.map((reason, index) => (
            <motion.div
              key={reason.title}
              initial={{ opacity: 0, x: -50 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              viewport={{ once: true }}
              className="group flex items-start gap-6 lg:gap-8 p-8 lg:p-12 rounded-2xl bg-base-900/50 border border-base-800/50 hover:border-clinical-accent/50 hover:bg-clinical-accent/5 transition-all duration-500"
            >
              <div className="flex-shrink-0 pt-1">
                <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-xl bg-gradient-to-br from-clinical-accent to-teal-500 flex items-center justify-center shadow-lg group-hover:scale-110 transition-all duration-300">
                  <reason.icon className="h-6 w-6 lg:h-7 lg:w-7 text-ivory" />
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-2xl lg:text-3xl font-display font-black uppercase tracking-tight text-ivory mb-4 group-hover:text-clinical-accent transition-colors">
                  {reason.title}
                </h3>
                <p className="text-lg font-medium text-base-300 leading-relaxed mb-6">
                  {reason.description}
                </p>
                <motion.div 
                  initial={{ x: 20, opacity: 0 }}
                  whileHover={{ x: 0, opacity: 1 }}
                  className="flex items-center gap-3 text-sm font-bold uppercase tracking-wider text-clinical-accent group-hover:translate-x-2 transition-transform duration-300"
                >
                  Clinical Reality
                  <ArrowRight className="h-4 w-4" />
                </motion.div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
