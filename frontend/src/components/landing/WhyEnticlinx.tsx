import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

const advantages = [
  {
    stat: '99.2%',
    statLabel: 'NER F1',
    title: 'Clinical Accuracy First',
    description:
      'HAN (Hierarchical Attention Networks) architecture optimized for nested clinical entity extraction — word, sentence, and document levels in a single forward pass.',
    color: 'text-jet-black',
  },
  {
    stat: '87K+',
    statLabel: 'ICD-11 Codes',
    title: 'ICD-11 Native Mapping',
    description:
      'Dynamic semantic engine with real-time keyword and FAISS vector-based ICD-11 normalization. Every entity receives the nearest clinically valid code.',
    color: 'text-blue-slate',
  },
  {
    stat: '320ms',
    statLabel: 'Avg. Latency',
    title: 'Non-Blocking Workflows',
    description:
      'FastAPI async background workers handle clinical throughput without UI latency. Pipeline state is managed transparently to clinicians.',
    color: 'text-jet-black',
  },
  {
    stat: '3 Roles',
    statLabel: 'Live-Synced',
    title: 'Real-time Parallelism',
    description:
      'WebSocket-driven FSM state synchronization across Nurse, Doctor, and Auditor roles for instant handoffs — no polling, no stale data.',
    color: 'text-cool-steel',
  },
  {
    stat: 'Zero-JWT',
    statLabel: 'Session Isolation',
    title: 'Enterprise RBAC',
    description:
      'Native MongoDB role-based access control with HTTP-only cookies and in-memory request protection. No JWT exposure — sessions live server-side.',
    color: 'text-blue-slate',
  },
  {
    stat: '100%',
    statLabel: 'HIPAA Ready',
    title: 'Compliance by Design',
    description:
      'Audit trails, secure persistence, TLS transport, and full provenance logging baked in — not bolted on.',
    color: 'text-success-green',
  },
];

export const WhyEnticlinx: React.FC = () => {
  return (
    <section id="why-enticlinx" className="py-32 lg:py-40 bg-white border-t border-cool-steel overflow-hidden relative">
      {/* Faint watermark */}
      <div className="absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none select-none overflow-hidden">
        <span className="text-[18vw] font-black uppercase tracking-tighter text-cool-steel/[0.04] leading-none">
          Why
        </span>
      </div>

      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <div className="inline-flex items-center gap-3 px-4 py-2 border border-blue-slate/20 bg-blue-slate/5 text-[10px] font-black uppercase tracking-[0.3em] text-blue-slate mb-8">
            6 Competitive Advantages
          </div>
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Why Enticlinx
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Not another generic NLP tool. Built specifically for clinical reality.
          </p>
        </motion.div>

        {/* Advantage grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-0 border border-cool-steel/40">
          {advantages.map((adv, index) => (
            <motion.div
              key={adv.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.07 }}
              viewport={{ once: true }}
              className="group relative p-10 lg:p-12 border-b border-r border-cool-steel/40 hover:bg-light-cyan/50 transition-colors duration-300 overflow-hidden"
            >
              {/* Hover accent bar */}
              <div className="absolute top-0 left-0 w-full h-0.5 bg-blue-slate scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />

              {/* Stat */}
              <div className={`text-4xl lg:text-5xl font-display font-black tabular-nums ${adv.color} mb-1`}>
                {adv.stat}
              </div>
              <div className="text-[9px] font-black uppercase tracking-[0.35em] text-blue-slate/50 mb-6">
                {adv.statLabel}
              </div>

              {/* Title */}
              <h3 className="text-xl font-display font-black uppercase tracking-tight text-jet-black mb-4 leading-tight">
                {adv.title}
              </h3>

              {/* Description */}
              <p className="text-sm text-text-secondary leading-relaxed font-medium mb-6">
                {adv.description}
              </p>

              {/* Arrow reveal */}
              <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-jet-black/40 group-hover:text-jet-black transition-colors duration-300">
                <div className="w-6 h-[1.5px] bg-current" />
                <span>Clinical Reality</span>
                <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
