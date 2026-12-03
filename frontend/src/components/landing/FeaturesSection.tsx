import React from 'react';
import { motion } from 'motion/react';
import { Brain, Database, Clock, Shield, Cpu, GitBranch } from 'lucide-react';

const features = [
  {
    title: 'Neural Intelligence',
    subtitle: 'BioBERT-HAN Architecture',
    description:
      'Hierarchical Attention Networks trained on clinical corpora extract nested medical entities with structural awareness — across word, sentence, and document levels simultaneously.',
    icon: Brain,
    badge: 'State-of-the-Art',
    accent: 'border-l-indigo-500',
    iconBg: 'bg-indigo-500',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    stat: { value: '99.2%', label: 'NER F1 Score' },
  },
  {
    title: 'Clinical Truth Store',
    subtitle: 'MongoDB Native Persistence',
    description:
      'Native MongoDB session and clinical-state resolution. Every entity, code, and physician action persists with full provenance trails for absolute audit-readiness.',
    icon: Database,
    badge: 'Enterprise-Scale',
    accent: 'border-l-emerald-500',
    iconBg: 'bg-emerald-500',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    stat: { value: '100%', label: 'HIPAA Compliant' },
  },
  {
    title: 'Real-Time Sync',
    subtitle: 'WebSocket FSM Engine',
    description:
      'WebSocket-driven Finite State Machine synchronization across Nurse, Doctor, and Auditor roles. Notes transition through states without page reloads.',
    icon: Clock,
    badge: 'Zero-Latency',
    accent: 'border-l-amber-500',
    iconBg: 'bg-amber-500',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    stat: { value: '320ms', label: 'Avg. Latency' },
  },
  {
    title: 'Secure RBAC',
    subtitle: 'Session-Based Auth',
    description:
      'Strict server-side session management with MongoDB-backed sessions and HTTP-only cookies. No bearer token exposure, only role-isolated clinical workflows.',
    icon: Shield,
    badge: 'Production-Hardened',
    accent: 'border-l-rose-500',
    iconBg: 'bg-rose-500',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    stat: { value: 'Zero-JWT', label: 'Session Isolation' },
  },
  {
    title: 'Async Background Engine',
    subtitle: 'FastAPI Background Jobs',
    description:
      'Clinical workloads are processed asynchronously by FastAPI background workers and job state tracking so the UI remains responsive.',
    icon: Cpu,
    badge: 'High-Throughput',
    accent: 'border-l-orange-500',
    iconBg: 'bg-orange-500',
    badgeColor: 'bg-orange-50 text-orange-700 border-orange-200',
    stat: { value: '2.4K+', label: 'Workflows / day' },
  },
  {
    title: 'ICD-11 Mapping',
    subtitle: 'Semantic Vector Search',
    description:
      'Dual-path ICD-11 normalization using keyword matching and FAISS-powered vector similarity. Always returns the clinically nearest valid code.',
    icon: GitBranch,
    badge: 'ICD-11 Native',
    accent: 'border-l-blue-500',
    iconBg: 'bg-blue-500',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    stat: { value: '87K+', label: 'ICD-11 Codes' },
  },
];

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="py-32 lg:py-40 relative bg-light-cyan overflow-hidden">
      {/* Watermark */}
      <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none select-none overflow-hidden">
        <span className="text-[22vw] font-black uppercase tracking-tighter text-cool-steel/[0.04] leading-none">
          Core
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
            6 Core Capabilities
          </div>
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Core Capabilities
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Built for the demands of clinical environments. Accuracy first, always.
          </p>
        </motion.div>

        {/* Feature grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08 }}
                viewport={{ once: true }}
                whileHover={{ y: -6 }}
                className={`group bg-white border border-cool-steel/60 border-l-4 ${feature.accent} shadow-sm hover:shadow-2xl transition-all duration-400 overflow-hidden relative`}
              >
                {/* Top header bar */}
                <div className="p-8 pb-0">
                  <div className="flex items-start justify-between mb-6">
                    <div className={`w-14 h-14 ${feature.iconBg} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                      <Icon className="h-7 w-7 text-white" />
                    </div>
                    <span className={`text-[9px] font-black uppercase tracking-[0.2em] border px-3 py-1.5 ${feature.badgeColor}`}>
                      {feature.badge}
                    </span>
                  </div>

                  <h3 className="text-2xl font-display font-black uppercase tracking-tight text-jet-black mb-1">
                    {feature.title}
                  </h3>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-slate/60 mb-4">
                    {feature.subtitle}
                  </p>
                  <p className="text-sm text-text-secondary leading-relaxed font-medium">
                    {feature.description}
                  </p>
                </div>

                {/* Stat footer */}
                <div className="p-8 pt-6 mt-6 border-t border-cool-steel/20 flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-display font-black text-jet-black">
                      {feature.stat.value}
                    </div>
                    <div className="text-[9px] font-black uppercase tracking-[0.25em] text-blue-slate/50">
                      {feature.stat.label}
                    </div>
                  </div>
                  <motion.div
                    className="w-8 h-8 border border-cool-steel/40 flex items-center justify-center group-hover:bg-jet-black group-hover:border-jet-black transition-all duration-300"
                    whileHover={{ rotate: 45 }}
                  >
                    <span className="text-cool-steel group-hover:text-white transition-colors text-lg font-black">→</span>
                  </motion.div>
                </div>

                {/* Hover glow */}
                <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-blue-slate/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
