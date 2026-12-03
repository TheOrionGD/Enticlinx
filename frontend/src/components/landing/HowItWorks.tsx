import React from 'react';
import { motion } from 'motion/react';
import { FileText, Brain, Stethoscope, Scale, CheckCircle2 } from 'lucide-react';

const steps = [
  {
    number: '01',
    title: 'Clinical Ingestion',
    role: 'Nurse / Staff',
    roleColor: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    description:
      'Nurses or staff submit raw clinical narratives via secure, session-authorized portals. Notes are persisted immediately and dispatched into the processing pipeline.',
    icon: FileText,
    accent: 'border-t-indigo-500',
    iconBg: 'bg-indigo-500',
  },
  {
    number: '02',
    title: 'HAN Extraction',
    role: 'AI Pipeline',
    roleColor: 'bg-purple-100 text-purple-700 border-purple-200',
    description:
      'BioBERT-HAN neural models analyze the narrative hierarchically — word → sentence → document — extracting entities with clinical precision.',
    icon: Brain,
    accent: 'border-t-purple-500',
    iconBg: 'bg-purple-500',
  },
  {
    number: '03',
    title: 'Physician Review',
    role: 'Doctor',
    roleColor: 'bg-blue-100 text-blue-700 border-blue-200',
    description:
      'Doctors validate AI-structured insights in their dedicated console and adjust extracted entities before handoff.',
    icon: Stethoscope,
    accent: 'border-t-blue-500',
    iconBg: 'bg-blue-500',
  },
  {
    number: '04',
    title: 'Compliance Audit',
    role: 'Auditor',
    roleColor: 'bg-slate-100 text-slate-700 border-slate-200',
    description:
      'Auditors perform final QA on validated records — ensuring billing accuracy, ICD-11 compliance, and legal precision before commit.',
    icon: Scale,
    accent: 'border-t-slate-600',
    iconBg: 'bg-slate-700',
  },
  {
    number: '05',
    title: 'Finalized Release',
    role: 'Registry',
    roleColor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    description:
      'Audit-ready records are committed to the secure clinical registry with full provenance trail. Synced across all roles in real time.',
    icon: CheckCircle2,
    accent: 'border-t-emerald-500',
    iconBg: 'bg-emerald-500',
  },
];

export const HowItWorks: React.FC = () => {
  return (
    <section
      id="how-it-works"
      className="py-32 lg:py-40 relative bg-white border-y border-cool-steel overflow-hidden"
    >
      {/* Faint background label */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden">
        <span className="text-[18vw] font-black uppercase tracking-tighter text-cool-steel/[0.035] leading-none">
          Pipeline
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
            5-Stage Clinical Workflow
          </div>
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Precision Pipeline
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Medical-grade accuracy through specialized AI models and enterprise architecture. Every
            note processed with clinical precision.
          </p>
        </motion.div>

        {/* Desktop: Horizontal pipeline */}
        <div className="hidden lg:block relative">
          {/* Connector line */}
          <div className="absolute top-[3.5rem] left-[10%] right-[10%] h-0.5 bg-gradient-to-r from-indigo-200 via-blue-slate/30 to-emerald-200 z-0" />
          <motion.div
            className="absolute top-[3.5rem] left-[10%] h-0.5 bg-gradient-to-r from-indigo-500 via-blue-slate to-emerald-500 z-10 origin-left"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            transition={{ duration: 1.2, ease: 'easeInOut', delay: 0.3 }}
            viewport={{ once: true }}
            style={{ width: '80%' }}
          />

          <div className="grid grid-cols-5 gap-4 relative z-20">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 40 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="flex flex-col items-center text-center group"
                >
                  {/* Icon circle */}
                  <motion.div
                    whileHover={{ scale: 1.12 }}
                    className={`relative w-14 h-14 ${step.iconBg} flex items-center justify-center shadow-xl mb-6 border-4 border-white z-10`}
                  >
                    <Icon className="h-7 w-7 text-white" />
                    <div className="absolute -top-5 -right-5 text-[10px] font-black text-blue-slate/40 font-display">
                      {step.number}
                    </div>
                  </motion.div>

                  {/* Role badge */}
                  <span className={`text-[9px] font-black uppercase tracking-widest border px-2.5 py-1 mb-4 ${step.roleColor}`}>
                    {step.role}
                  </span>

                  {/* Card */}
                  <div className={`bg-white border border-cool-steel/60 p-5 shadow-md hover:shadow-xl transition-all duration-300 group-hover:-translate-y-1 border-t-4 ${step.accent} w-full`}>
                    <h3 className="text-base font-display font-black uppercase tracking-tight text-jet-black mb-3 leading-tight">
                      {step.title}
                    </h3>
                    <p className="text-[11px] text-text-secondary leading-relaxed font-medium">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Mobile: Vertical timeline */}
        <div className="lg:hidden relative">
          <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-indigo-300 via-blue-slate/30 to-emerald-300" />
          <div className="space-y-8">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.08 }}
                  viewport={{ once: true }}
                  className="flex gap-6 pl-2"
                >
                  {/* Icon */}
                  <div className={`flex-shrink-0 w-10 h-10 ${step.iconBg} flex items-center justify-center border-4 border-white shadow-lg z-10`}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  {/* Content */}
                  <div className={`flex-1 bg-white border border-cool-steel/60 p-6 shadow-sm border-l-4 ${step.accent.replace('border-t-', 'border-l-')}`}>
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-[9px] font-black font-display text-blue-slate/40">{step.number}</span>
                      <span className={`text-[9px] font-black uppercase tracking-widest border px-2 py-0.5 ${step.roleColor}`}>
                        {step.role}
                      </span>
                    </div>
                    <h3 className="text-xl font-display font-black uppercase tracking-tight text-jet-black mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-text-secondary leading-relaxed font-medium">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Bottom CTA */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-24"
        >
          <a href="#live-preview">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.97 }}
              className="px-14 py-5 bg-jet-black text-light-cyan text-sm font-black uppercase tracking-widest hover:bg-blue-slate transition-colors duration-300 shadow-xl"
            >
              See It Live →
            </motion.button>
          </a>
        </motion.div>
      </div>
    </section>
  );
};
