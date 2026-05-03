import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';

const reasons = [
  {
    title: 'Clinical Accuracy First',
    description: 'HAN (Hierarchical Attention Networks) architecture optimized for nested clinical entity extraction',
    icon: Check,
  },
  {
    title: 'ICD-11 Native Mapping',
    description: 'Dynamic semantic engine with real-time keyword and vector-based ICD-11 normalization',
    icon: Check,
  },
  {
    title: 'Non-Blocking Workflows',
    description: 'Redis/Celery async architecture handles massive clinical throughput without UI latency',
    icon: Check,
  },
  {
    title: 'Real-time Parallelism',
    description: 'WebSocket-driven state synchronization across Nurse, Doctor, and Auditor roles for instant handoffs.',
    icon: Check,
  },
  {
    title: 'Enterprise RBAC',
    description: 'Native MongoDB role-based access control for Doctors, Auditors, and Administrators',
    icon: Check,
  },
];

export const WhyEntityEase: React.FC = () => {
  return (
    <section id="why-entityease" className="py-32 bg-white border-t border-cool-steel">
      <div className="max-w-4xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Why EntityEase
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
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
              className="group flex items-start gap-6 lg:gap-10 p-10 lg:p-14 rounded-none bg-light-cyan/50 border border-cool-steel hover:border-blue-slate hover:bg-white transition-all duration-500 shadow-sm hover:shadow-xl border-l-4 border-l-blue-slate"
            >
              <div className="flex-shrink-0 pt-1">
                <div className="w-12 h-12 lg:w-16 lg:h-16 rounded-none bg-white border border-blue-slate/30 flex items-center justify-center shadow-lg group-hover:scale-110 transition-all duration-300">
                  <reason.icon className="h-6 w-6 lg:h-8 lg:w-8 text-jet-black" />
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-2xl lg:text-3xl font-display font-black uppercase tracking-tight text-text-primary mb-5 group-hover:text-jet-black transition-colors leading-[0.9]">
                  {reason.title}
                </h3>
                <p className="text-lg font-medium text-text-secondary leading-relaxed mb-8">
                  {reason.description}
                </p>
                <motion.div 
                  initial={{ x: 20, opacity: 0 }}
                  whileHover={{ x: 0, opacity: 1 }}
                  className="flex items-center gap-4 text-xs font-black uppercase tracking-[0.2em] text-jet-black group-hover:translate-x-2 transition-transform duration-300"
                >
                  <div className="w-6 h-[2px] bg-blue-slate" />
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

