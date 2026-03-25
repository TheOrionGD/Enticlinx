import React from 'react';
import { motion } from 'motion/react';

const testimonials = [
  {
    quote: "Reduced documentation time by 73%. Our clinicians can now focus on patient care rather than data entry.",
    author: "Dr. Sarah Chen",
    title: "Chief Medical Officer, Regional Health System",
    company: "500+ Beds"
  },
  {
    quote: "ICD-11 mapping accuracy is unmatched. Finally, billing and compliance in one workflow.",
    author: "Mark Rivera",
    title: "VP Clinical Operations",
    company: "Multi-Site Network"
  },
  {
    quote: "Scales effortlessly during peak hours. Zero dropped requests, perfect for our volume.",
    author: "Priya Patel, MD",
    title: "Head of Cardiology",
    company: "Tertiary Care Center"
  },
];

export const TestimonialSection: React.FC = () => {
  return (
    <section className="py-32 bg-silver-light border-b border-silver-medium">
      <div className="max-w-4xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-gold-dark via-gold-medium to-gold-dark bg-clip-text text-transparent mb-6">
            What Clinicians Say
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Deployed in production hospital systems nationwide.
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
              <div className="bg-white rounded-none p-12 lg:p-20 hover:shadow-2xl transition-all duration-500 border border-silver-medium hover:border-gold-medium shadow-sm border-l-8 border-l-gold-medium">
                <div className="lg:grid lg:grid-cols-3 lg:gap-16 lg:items-start">
                  <div className="lg:col-span-2">
                    <div className="text-2xl lg:text-3xl font-medium text-text-primary leading-relaxed mb-8 lg:mb-0 transition-colors duration-300 italic">
                      "{testimonial.quote}"
                    </div>
                  </div>
                  <div className="lg:text-right mt-8 lg:mt-0">
                    <div className="inline-flex items-center gap-4 mb-4">
                      <div className="w-14 h-14 rounded-none bg-gold-medium/10 border border-gold-medium/30 flex items-center justify-center">
                        <span className="font-black uppercase text-gold-dark text-sm tracking-widest">
                          {testimonial.author.split(' ').map(n => n[0]).join('')}
                        </span>
                      </div>
                      <div className="text-left lg:text-right">
                        <h4 className="font-display font-black uppercase text-xl tracking-tighter text-text-primary leading-none mb-1">
                          {testimonial.author}
                        </h4>
                        <p className="text-[10px] uppercase tracking-[0.3em] font-black text-gold-dark">
                          {testimonial.title}
                        </p>
                      </div>
                    </div>
                    <div className="text-2xl lg:text-4xl font-black uppercase tracking-tighter text-silver-dark/40 group-hover:text-gold-medium/30 transition-colors">
                      {testimonial.company}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quote mark overlay */}
              <motion.div 
                className="absolute top-12 left-12 lg:top-16 lg:left-24 opacity-5 text-8xl group-hover:opacity-10 transition-opacity duration-500 font-serif text-gold-medium"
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

