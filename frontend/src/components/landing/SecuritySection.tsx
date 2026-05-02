import React from 'react';
import { motion } from 'motion/react';
import { Shield, Lock, Database, Activity } from 'lucide-react';

const securityFeatures = [
  {
    title: 'Native Session Auth',
    description: 'Server-side session management with MongoDB-native persistence and secure, HTTP-only cookies for maximum protection.',
    icon: Lock,
    gradient: 'from-gold-medium to-gold-dark',
  },
  {
    title: 'MongoDB RBAC',
    description: 'Deep role-based access control (Admin, Doctor, Auditor) managed directly within your clinical database for absolute truth.',
    icon: Shield,
    gradient: 'from-silver-medium to-silver-dark',
  },
  {
    title: 'Encrypted Persistence',
    description: 'All session state and clinical data are encrypted at rest and in transit, ensuring HIPAA-compliant document processing.',
    icon: Database,
    gradient: 'from-gold-dark to-gold-medium',
  },
  {
    title: 'Identity Verification',
    description: 'Multi-layered identity validation on every request, backed by Redis-powered rate limiting and real-time security auditing.',
    icon: Activity,
    gradient: 'from-silver-dark to-gold-dark',
  },
];

export const SecuritySection: React.FC = () => {
  return (
    <section id="security" className="py-32 bg-silver-light relative border-b border-silver-medium">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-gold-dark via-gold-medium to-gold-dark bg-clip-text text-transparent mb-6">
            Enterprise Security
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-3xl mx-auto leading-relaxed">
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
              <div className="bg-white rounded-none p-10 lg:p-14 hover:shadow-2xl transition-all duration-500 border border-silver-medium hover:border-gold-medium shadow-sm border-t-2 border-t-gold-medium/10">
                <div className="flex items-start gap-6 lg:gap-10">
                  <div className="flex-shrink-0 pt-2">
                    <div className={`w-16 h-16 lg:w-20 lg:h-20 rounded-none bg-gradient-to-br ${feature.gradient} flex items-center justify-center shadow-xl group-hover:rotate-6 transition-all duration-500 group-hover:scale-110 border border-white/20`}>
                      <feature.icon className="h-8 w-8 text-white drop-shadow-lg" />
                    </div>
                  </div>

                  <div className="flex-1">
                    <h3 className="text-2xl lg:text-3xl font-display font-black uppercase tracking-tight text-text-primary mb-4 leading-[0.9]">
                      {feature.title}
                    </h3>
                    <p className="text-lg font-medium text-text-secondary leading-relaxed mb-8">
                      {feature.description}
                    </p>
                    <div className="flex items-center gap-4 text-xs font-black uppercase tracking-widest text-gold-dark group-hover:text-gold-medium transition-colors">
                      <div className="w-12 h-[2px] bg-gold-medium" />
                      Healthcare Ready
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
          className="grid md:grid-cols-4 gap-8 mt-24 pt-24 border-t border-silver-medium"
        >
          <div className="text-center">
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tight text-gold-dark mb-2">
              REDIS
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Rate Limiting Active
            </div>
          </div>
          <div className="text-center">
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tight text-silver-dark mb-2">
              ZERO-JWT
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Session Isolation
            </div>
          </div>
          <div className="text-center">
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tight text-gold-medium mb-2">
              TLS 1.3
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Encrypted Transit
            </div>
          </div>
          <div className="text-center">
            <div className="text-4xl lg:text-6xl font-black font-display uppercase tracking-tight text-gold-dark mb-2">
              MONGO
            </div>
            <div className="text-[10px] uppercase tracking-[0.4em] font-black text-text-secondary">
              Native Clinical RBAC
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

