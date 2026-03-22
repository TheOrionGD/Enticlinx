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
    <section className="py-32 bg-gradient-to-b from-base-900 to-base-950/50">
      <div className="max-w-4xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-20"
        >
          <h2 className="text-5xl lg:text-6xl font-display font-black uppercase tracking-tight text-ivory mb-6">
            What Clinicians Say
          </h2>
          <p className="text-xl font-medium text-base-300/80 max-w-2xl mx-auto">
            Deployed in production hospital systems nationwide.
          </p>
        </motion.div>

        <div className="space-y-12 lg:space-y-16">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={testimonial.author}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.2 }}
              viewport={{ once: true }}
              className="group relative"
            >
              <div className="panel-clinical rounded-3xl p-12 lg:p-16 hover:shadow-2xl hover:shadow-clinical-accent/10 transition-all duration-500 border border-base-800/50 hover:border-clinical-accent/30 backdrop-blur-sm">
                <div className="lg:grid lg:grid-cols-3 lg:gap-12 lg:items-start">
                  <div className="lg:col-span-2">
                    <div className="text-2xl lg:text-3xl font-medium text-ivory/90 leading-relaxed mb-8 lg:mb-0 [&>p]:hover:text-ivory transition-colors duration-300">
                      "{testimonial.quote}"
                    </div>
                  </div>
                  <div className="lg:text-right mt-8 lg:mt-0">
                    <div className="inline-flex items-center gap-3 mb-2">
                      <div className="w-14 h-14 rounded-2xl bg-clinical-accent/20 border-2 border-clinical-accent/40 flex items-center justify-center">
                        <span className="font-bold uppercase text-clinical-accent text-sm tracking-wider">
                          {testimonial.author.split(' ').map(n => n[0]).join('')}
                        </span>
                      </div>
                      <div>
                        <h4 className="font-display font-bold uppercase text-lg tracking-tight text-ivory">
                          {testimonial.author}
                        </h4>
                        <p className="text-sm uppercase tracking-[0.3em] font-bold text-base-500">
                          {testimonial.title}
                        </p>
                      </div>
                    </div>
                    <div className="text-2xl lg:text-3xl font-black uppercase tracking-tight text-clinical-accent/60">
                      {testimonial.company}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quote mark overlay */}
              <motion.div 
                className="absolute top-12 left-12 lg:top-16 lg:left-20 opacity-5 text-7xl group-hover:opacity-10 transition-opacity duration-500"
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
