import React from 'react';
import { motion } from 'motion/react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Brain, Clock, Shield, Database } from 'lucide-react';

const features = [
  {
    title: 'Medical-Grade NLP',
    description: 'BioBERT + Hierarchical Attention Networks for superior clinical entity recognition',
    icon: Brain,
    badge: '99.2% F1',
    color: 'text-clinical-accent bg-clinical-accent/10 border-clinical-accent/20',
  },
  {
    title: 'ICD-11 Native',
    description: 'Direct semantic mapping to international standards without keyword lookup',
    icon: Database,
    badge: 'Enterprise',
    color: 'text-teal-400 bg-teal-500/10 border-teal-500/20',
  },
  {
    title: 'Async Architecture',
    description: 'Non-blocking workflows with Redis queueing and Celery distributed workers',
    icon: Clock,
    badge: 'Zero Latency UI',
    color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    title: 'Secure Processing',
    description: 'Firebase Auth + RBAC + Redis rate limiting + structured audit trails',
    icon: Shield,
    badge: 'HIPAA-Ready',
    color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  },
];

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="py-32 relative">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tight bg-gradient-to-r from-ivory to-clinical-accent bg-clip-text text-transparent mb-6">
            Core Capabilities
          </h2>
          <p className="text-xl font-medium text-base-300/80 max-w-3xl mx-auto">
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
              whileHover={{ y: -10, scale: 1.02 }}
              className="group panel-clinical p-8 lg:p-10 rounded-2xl cursor-pointer border border-base-800 hover:border-clinical-accent/50 hover:shadow-[0_20px_40px_rgba(0,0,0,0.4)] transition-all duration-500 overflow-hidden relative"
            >
              {/* Glow overlay */}
              <motion.div 
                className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{ background: 'radial-gradient(circle at 20% 80%, rgba(75,106,142,0.15) 0%, transparent 50%)' }}
              />

              {/* Icon */}
              <div className="relative z-10 mb-6">
          <div className={`w-20 h-20 lg:w-24 lg:h-24 mx-auto bg-gradient-to-br ${feature.color.replace('text-', 'bg-gradient-to-br from-')} group-hover:from-[var(--color-clinical-accent)] rounded-2xl flex items-center justify-center shadow-xl group-hover:scale-110 transition-all duration-500`}>
                  <feature.icon className={feature.color} />
                </div>
              </div>

              <div className="relative z-10 space-y-4 text-center">
                <Badge className={`font-bold uppercase tracking-widest text-xs px-4 py-2 shadow-md ${feature.color}`}>
                  {feature.badge}
                </Badge>
                <h3 className="text-2xl lg:text-3xl font-display font-black uppercase tracking-tight text-ivory group-hover:text-clinical-accent transition-all duration-300">
                  {feature.title}
                </h3>
                <p className="text-base text-base-400 leading-relaxed">
                  {feature.description}
                </p>

                {/* Hover reveal arrow */}
                <motion.div 
                  initial={{ x: 10, opacity: 0 }}
                  whileHover={{ x: 0, opacity: 1 }}
                  className="flex items-center justify-center mt-6 text-clinical-accent/70"
                >
                  <div className="w-8 h-px bg-gradient-to-r from-transparent to-current" />
                  <span className="mx-3 text-sm uppercase tracking-wider font-bold">Learn More</span>
                  <div className="w-8 h-px bg-gradient-to-l from-transparent to-current" />
                </motion.div>
              </div>

              {/* Ring glow */}
              <motion.div 
                className="absolute -inset-2 rounded-2xl bg-gradient-to-r from-clinical-accent/20 via-transparent to-teal-500/20 opacity-0 blur-xl"
                animate={{ 
                  scale: [1, 1.2, 1],
                  opacity: [0, 0.3, 0]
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
