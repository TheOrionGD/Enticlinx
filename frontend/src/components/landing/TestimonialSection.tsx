import React from 'react';
import { motion } from 'motion/react';

const testimonials = [
  {
    quote: "We built the Doctor workspace so clinicians can validate HAN extractions and keep the workflow tightly aligned with care pathways.",
    author: "Gangash",
    title: "Lead Doctor Module Engineer",
    company: "Enticlinx Core"
  },
  {
    quote: "The Auditor module was designed to surface audit-ready ICD-11 recommendations with full provenance and review history.",
    author: "Devicharan",
    title: "Audit Workflow Lead",
    company: "Enticlinx Core"
  },
  {
    quote: "Admin and RBAC services were shipped with secure session isolation first, so every role stays in the right clinical lane.",
    author: "Godfrey",
    title: "Core Platform Architect",
    company: "Enticlinx Core"
  },
];

export const TestimonialSection: React.FC = () => {
  return (
    <section className="py-32 bg-light-cyan border-b border-cool-steel">
      <div className="max-w-4xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            What the Team Built
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Delivered by the engineers who authored the Doctor, Auditor, and Admin role modules.
          </p>
        </motion.div>

        <div className="space-y-12 lg:space-y-20">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={testimonial.author}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.2 }}
              viewport={{ once: true }}
              className="group relative"
            >
              <div className="bg-white rounded-none p-12 lg:p-20 hover:shadow-2xl transition-all duration-500 border border-cool-steel hover:border-blue-slate shadow-sm border-l-8 border-l-blue-slate">
                <div className="lg:grid lg:grid-cols-3 lg:gap-16 lg:items-start">
                  <div className="lg:col-span-2">
                    <div className="text-2xl lg:text-3xl font-medium text-text-primary leading-relaxed mb-8 lg:mb-0 transition-colors duration-300 italic">
                      "{testimonial.quote}"
                    </div>
                  </div>
                  <div className="lg:text-right mt-8 lg:mt-0">
                    <div className="inline-flex items-center gap-4 mb-4">
                      <div className="w-14 h-14 rounded-none bg-blue-slate/10 border border-blue-slate/30 flex items-center justify-center">
                        <span className="font-black uppercase text-jet-black text-sm tracking-widest">
                          {testimonial.author.split(' ').map(n => n[0]).join('')}
                        </span>
                      </div>
                      <div className="text-left lg:text-right">
                        <h4 className="font-display font-black uppercase text-xl tracking-tighter text-text-primary leading-none mb-1">
                          {testimonial.author}
                        </h4>
                        <p className="text-[10px] uppercase tracking-[0.3em] font-black text-jet-black">
                          {testimonial.title}
                        </p>
                      </div>
                    </div>
                    <div className="text-2xl lg:text-4xl font-black uppercase tracking-tighter text-cool-steel/40 group-hover:text-blue-slate/30 transition-colors">
                      {testimonial.company}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quote mark overlay */}
              <motion.div 
                className="absolute top-12 left-12 lg:top-16 lg:left-24 opacity-5 text-8xl group-hover:opacity-10 transition-opacity duration-500 font-serif text-blue-slate"
                initial={{ scale: 0.8 }}
                whileHover={{ scale: 1 }}
              >
                &ldquo;
              </motion.div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

