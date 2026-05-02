import React from 'react';
import { motion } from 'motion/react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Brain, Clock, Shield, Database } from 'lucide-react';

const features = [
  {
    title: 'Zero-Illusion NLP',
    description: 'Noise-free HAN + Transformer pipeline for deterministic clinical entity extraction',
    icon: Brain,
    badge: 'Production-Ready',
    color: 'text-gold-dark bg-gold-light border-gold-medium/20',
  },
  {
    title: 'MongoDB Clinical Truth',
    description: 'Dynamic ICD-11 mapping and clinical metadata served exclusively via MongoDB',
    icon: Database,
    badge: 'Database-Native',
    color: 'text-silver-dark bg-silver-light border-silver-medium/40',
  },
  {
    title: 'Async Architecture',
    description: 'Non-blocking workflows with Redis queueing and Celery distributed workers',
    icon: Clock,
    badge: 'Zero Latency UI',
    color: 'text-gold-medium bg-gold-light border-gold-medium/30',
  },
  {
    title: 'Secure Sessions',
    description: 'Stateless session-based auth + MongoDB RBAC + strict audit trails',
    icon: Shield,
    badge: 'Zero-Firebase',
    color: 'text-text-primary bg-silver-medium/10 border-silver-medium/30',
  },
];

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="py-32 relative bg-silver-light">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-gold-dark via-gold-medium to-gold-dark bg-clip-text text-transparent mb-6">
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
              className="group bg-white p-8 lg:p-10 rounded-none cursor-pointer border border-silver-medium hover:border-gold-medium hover:shadow-2xl transition-all duration-500 overflow-hidden relative shadow-sm border-t-2 border-t-gold-medium/10"
            >
              {/* Glow overlay */}
              <motion.div 
                className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-10 transition-opacity duration-500"
                style={{ background: 'radial-gradient(circle at 20% 80%, rgba(212, 175, 55, 0.2) 0%, transparent 60%)' }}
              />

              {/* Icon */}
              <div className="relative z-10 mb-8">
                <div className={`w-20 h-20 lg:w-24 lg:h-24 mx-auto bg-silver-light border border-silver-medium group-hover:border-gold-medium rounded-none flex items-center justify-center shadow-inner transition-all duration-500 group-hover:scale-110`}>
                  <feature.icon className={`h-8 w-8 lg:h-10 lg:w-10 ${feature.color.split(' ')[0]}`} />
                </div>
              </div>

              <div className="relative z-10 space-y-4 text-center">
                <Badge className={`font-black uppercase tracking-widest text-[10px] px-4 py-1.5 shadow-sm border ${feature.color}`}>
                  {feature.badge}
                </Badge>
                <h3 className="text-2xl lg:text-3xl font-display font-black uppercase tracking-tight text-text-primary group-hover:text-gold-dark transition-all duration-300">
                  {feature.title}
                </h3>
                <p className="text-sm lg:text-base text-text-secondary leading-relaxed font-medium">
                  {feature.description}
                </p>

                {/* Hover reveal arrow */}
                <motion.div 
                  initial={{ x: 10, opacity: 0 }}
                  whileHover={{ x: 0, opacity: 1 }}
                  className="flex items-center justify-center mt-8 text-gold-dark/70"
                >
                  <div className="w-8 h-[2px] bg-gradient-to-r from-transparent to-current" />
                  <span className="mx-4 text-xs uppercase tracking-widest font-black">Learn More</span>
                  <div className="w-8 h-[2px] bg-gradient-to-l from-transparent to-current" />
                </motion.div>
              </div>

              {/* Ring glow */}
              <motion.div 
                className="absolute -inset-2 rounded-none bg-gradient-to-r from-gold-medium/10 via-transparent to-gold-dark/10 opacity-0 blur-xl"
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

