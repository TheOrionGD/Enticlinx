import React from 'react';
import { motion } from 'motion/react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Brain, Clock, Shield, Database } from 'lucide-react';

const features = [
  {
    title: 'Neural Intelligence',
    description: 'High-throughput Llama-3-70b (Groq) pipeline for structured clinical extraction.',
    icon: Brain,
    badge: 'State-of-the-Art',
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
  },
  {
    title: 'Clinical Truth Store',
    description: 'Native MongoDB session + clinical state resolution for absolute data integrity.',
    icon: Database,
    badge: 'Enterprise-Scale',
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  },
  {
    title: 'Real-Time Sync',
    description: 'WebSocket-driven FSM synchronization across roles (Nurse, Doctor, Auditor).',
    icon: Clock,
    badge: 'Zero-Latency',
    color: 'text-amber-600 bg-amber-50 border-amber-200',
  },
  {
    title: 'Secure RBAC',
    description: 'Strict session-based authorization and role-isolated clinical modules.',
    icon: Shield,
    badge: 'Production-Hardened',
    color: 'text-rose-600 bg-rose-50 border-rose-200',
  },
];

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="py-32 relative bg-light-cyan">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Core Capabilities
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-3xl mx-auto leading-relaxed">
            Built for the demands of clinical environments. Accuracy first.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              viewport={{ once: true }}
              whileHover={{ y: -10 }}
              className="group bg-white p-8 lg:p-10 rounded-none cursor-pointer border border-cool-steel hover:border-blue-slate hover:shadow-2xl transition-all duration-500 overflow-hidden relative shadow-sm border-t-2 border-t-blue-slate/10"
            >
              {/* Glow overlay */}
              <motion.div 
                className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-10 transition-opacity duration-500"
                style={{ background: 'radial-gradient(circle at 20% 80%, rgba(212, 175, 55, 0.2) 0%, transparent 60%)' }}
              />

              {/* Icon */}
              <div className="relative z-10 mb-8">
                <div className={`w-20 h-20 lg:w-24 lg:h-24 mx-auto bg-light-cyan border border-cool-steel group-hover:border-blue-slate rounded-none flex items-center justify-center shadow-inner transition-all duration-500 group-hover:scale-110`}>
                  <feature.icon className={`h-8 w-8 lg:h-10 lg:w-10 ${feature.color.split(' ')[0]}`} />
                </div>
              </div>

              <div className="relative z-10 space-y-4 text-center">
                <Badge className={`font-black uppercase tracking-widest text-[10px] px-4 py-1.5 shadow-sm border ${feature.color}`}>
                  {feature.badge}
                </Badge>
                <h3 className="text-2xl lg:text-3xl font-display font-black uppercase tracking-tight text-text-primary group-hover:text-jet-black transition-all duration-300">
                  {feature.title}
                </h3>
                <p className="text-sm lg:text-base text-text-secondary leading-relaxed font-medium">
                  {feature.description}
                </p>

                {/* Hover reveal arrow */}
                <motion.div 
                  initial={{ x: 10, opacity: 0 }}
                  whileHover={{ x: 0, opacity: 1 }}
                  className="flex items-center justify-center mt-8 text-jet-black/70"
                >
                  <div className="w-8 h-[2px] bg-gradient-to-r from-transparent to-current" />
                  <span className="mx-4 text-xs uppercase tracking-widest font-black">Learn More</span>
                  <div className="w-8 h-[2px] bg-gradient-to-l from-transparent to-current" />
                </motion.div>
              </div>

              {/* Ring glow */}
              <motion.div 
                className="absolute -inset-2 rounded-none bg-gradient-to-r from-blue-slate/10 via-transparent to-jet-black/10 opacity-0 blur-xl"
                animate={{ 
                  scale: [1, 1.2, 1],
                  opacity: [0, 0.2, 0]
                }}
                transition={{ 
                  duration: 3,
                  repeat: Infinity,
                  delay: 0.5 
                }}
              />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

