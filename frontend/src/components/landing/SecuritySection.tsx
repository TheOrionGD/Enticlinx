import React from 'react';
import { motion } from 'motion/react';
import { Shield, Lock, Database, Activity, CheckCircle } from 'lucide-react';

const securityFeatures = [
  {
    title: 'Native Session Auth',
    description:
      'Server-side session management with MongoDB-native persistence and HTTP-only cookies — no JWT exposure, no token theft vector.',
    icon: Lock,
    gradient: 'from-slate-800 to-blue-slate',
  },
  {
    title: 'MongoDB RBAC',
    description:
      'Deep role-based access control (Admin, Doctor, Nurse, Auditor) managed directly in your clinical database for absolute truth.',
    icon: Shield,
    gradient: 'from-blue-slate to-slate-700',
  },
  {
    title: 'Secure Transport',
    description:
      'Clinical payloads are protected in transit with TLS-capable endpoints and strict cookie policies — ready for healthcare deployment.',
    icon: Database,
    gradient: 'from-slate-900 to-blue-slate',
  },
  {
    title: 'Adaptive Rate Limiting',
    description:
      'In-memory request controls and session validation protect every endpoint from abusive traffic while preserving throughput.',
    icon: Activity,
    gradient: 'from-blue-slate to-slate-900',
  },
];

const badges = [
  { label: 'IN-MEM', sub: 'Rate Limiting', color: 'text-red-400' },
  { label: 'ZERO-JWT', sub: 'Session Isolation', color: 'text-blue-400' },
  { label: 'TLS 1.3', sub: 'Encrypted Transit', color: 'text-emerald-400' },
  { label: 'MONGO', sub: 'Native RBAC', color: 'text-green-400' },
  { label: 'HIPAA', sub: '100% Compliant', color: 'text-yellow-400' },
  { label: 'HTTP-Only', sub: 'Cookie Auth', color: 'text-purple-400' },
];

export const SecuritySection: React.FC = () => {
  return (
    <section id="security" className="py-32 lg:py-40 relative overflow-hidden bg-jet-black">
      {/* Subtle dot grid on dark */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.04] pointer-events-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="dark-dot-grid" x="0" y="0" width="32" height="32" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1.5" fill="#9db4c0" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dark-dot-grid)" />
      </svg>

      {/* Gradient blobs */}
      <div className="absolute top-1/4 -left-40 w-[500px] h-[500px] bg-blue-slate/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-40 w-[400px] h-[400px] bg-blue-slate/5 rounded-full blur-[80px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <div className="inline-flex items-center gap-3 px-4 py-2 border border-cool-steel/20 bg-cool-steel/5 text-[10px] font-black uppercase tracking-[0.3em] text-cool-steel mb-8">
            <Shield className="h-3 w-3" />
            Enterprise Security
          </div>
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter text-white mb-6">
            Built for Healthcare{' '}
            <span className="text-blue-slate">Compliance</span>
          </h2>
          <p className="text-xl font-medium text-cool-steel/70 max-w-2xl mx-auto leading-relaxed">
            Security is not a feature — it is the foundation. Every layer of Enticlinx is hardened for clinical-grade data.
          </p>
        </motion.div>

        {/* Feature cards — 2x2 */}
        <div className="grid md:grid-cols-2 gap-6 mb-20">
          {securityFeatures.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                viewport={{ once: true }}
                className="group relative bg-white/[0.04] border border-white/10 hover:border-blue-slate/40 hover:bg-white/[0.07] transition-all duration-500 p-10 overflow-hidden"
              >
                {/* Glow on hover */}
                <div className="absolute inset-0 bg-gradient-to-br from-blue-slate/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                <div className="flex items-start gap-6 relative z-10">
                  <div className={`flex-shrink-0 w-16 h-16 bg-gradient-to-br ${feature.gradient} flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform duration-300`}>
                    <Icon className="h-8 w-8 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-display font-black uppercase tracking-tight text-white mb-3">
                      {feature.title}
                    </h3>
                    <p className="text-base font-medium text-cool-steel/70 leading-relaxed mb-5">
                      {feature.description}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-blue-slate/60 group-hover:text-blue-slate transition-colors">
                      <CheckCircle className="h-3 w-3" />
                      Healthcare Ready
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Compliance badge wall */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="border-t border-white/10 pt-16"
        >
          <p className="text-center text-[9px] font-black uppercase tracking-[0.4em] text-cool-steel/40 mb-10">
            Compliance & Security Standards
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {badges.map((badge, i) => (
              <motion.div
                key={badge.label}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.06 }}
                viewport={{ once: true }}
                whileHover={{ scale: 1.05 }}
                className="bg-white/[0.04] border border-white/10 hover:border-white/20 p-5 text-center transition-all duration-300"
              >
                <div className={`text-xl font-display font-black uppercase tracking-tighter ${badge.color} mb-1`}>
                  {badge.label}
                </div>
                <div className="text-[8px] font-black uppercase tracking-[0.3em] text-cool-steel/40">
                  {badge.sub}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};
