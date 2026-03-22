import React from 'react';
import { motion } from 'motion/react';
import { Shield, Lock, Database, Activity } from 'lucide-react';

const securityFeatures = [
  {
    title: 'Firebase JWT Auth',
    description: 'Industry-standard token-based authentication with automatic refresh',
    icon: Lock,
    gradient: 'from-indigo-500 to-blue-500',
  },
  {
    title: 'Granular RBAC',
    description: 'Role-based access control with clinician, admin, auditor permissions',
    icon: Shield,
    gradient: 'from-emerald-500 to-teal-500',
  },
  {
    title: 'Redis Rate Limiting',
    description: 'Distributed rate limiting prevents abuse and ensures fair usage',
    icon: Activity,
    gradient: 'from-amber-500 to-orange-500',
  },
  {
    title: 'Structured Audit',
    description: 'Complete audit trail of all document processing and access events',
    icon: Database,
    gradient: 'from-purple-500 to-violet-500',
  },
];

export const SecuritySection: React.FC = () => {
  return (
    <section id="security" className="py-32 bg-base-950 relative">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tight bg-gradient-to-r from-slate-300 to-ivory bg-clip-text text-transparent mb-6">
            Enterprise Security
          </h2>
          <p className="text-xl font-medium text-base-300/80 max-w-3xl mx-auto">
            Built for healthcare compliance from the foundation up.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
          {securityFeatures.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.15 }}
              viewport={{ once: true }}
              className="group relative"
            >
              <div className="panel-clinical rounded-3xl p-10 lg:p-12 hover:shadow-2xl hover:shadow-clinical-accent/10 transition-all duration-500 border border-base-800 hover:border-slate-500/50">
                <div className="flex items-start gap-6 lg:gap-8">
                  <div className="flex-shrink-0 pt-2">
                    <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center shadow-2xl group-hover:rotate-3 transition-all duration-500 group-hover:scale-110`}>
                      <feature.icon className="h-8 w-8 text-ivory drop-shadow-lg" />
                    </div>
                  </div>

                  <div className="flex-1">
                    <h3 className="text-2xl lg:text-3xl font-display font-black uppercase tracking-tight text-ivory mb-4">
                      {feature.title}
                    </h3>
                    <p className="text-lg font-medium text-base-300 leading-relaxed mb-8">
                      {feature.description}
                    </p>
                    <div className="flex items-center gap-3 text-sm font-bold uppercase tracking-wider text-slate-400 group-hover:text-slate-200 transition-colors">
                      Healthcare Ready
                      <div className="w-20 h-px bg-gradient-to-r from-slate-500/50 to-transparent" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating security badge */}
              <motion.div 
                className="absolute top-8 -right-12 lg:-right-16 opacity-10 group-hover:opacity-20 transition-opacity duration-500"
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ duration: 3, repeat: Infinity }}
              >
                <Shield className="h-24 w-24 text-slate-500" />
              </motion.div>
            </motion.div>
          ))}
        </div>

        {/* Trust indicators */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="grid md:grid-cols-4 gap-8 mt-24 pt-24 border-t border-base-800/50"
        >
          <div className="text-center">
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-clinical-accent mb-2">
              2M+
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Clinical Docs Trained
            </div>
          </div>
          <div className="text-center">
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-teal-400 mb-2">
              99.2%
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Entity F1 Score
            </div>
          </div>
          <div className="text-center">
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-emerald-400 mb-2">
              10K+
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Docs/Day Capacity
            </div>
          </div>
          <div className="text-center">
            <div className="text-4xl lg:text-5xl font-black font-display uppercase tracking-tight text-violet-400 mb-2">
              SOC2
            </div>
            <div className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
              Compliance Ready
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
