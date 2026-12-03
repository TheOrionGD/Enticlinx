import React, { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import { Shield, Server, Cpu, Brain, Database } from 'lucide-react';

const stages = [
  { title: 'Secure Intake', sub: 'RBAC + Encrypted Forms', description: 'Clinical notes enter through role-secured portals. Input is validated, encrypted, and session-stamped.', icon: Shield, color: 'from-slate-800 to-blue-slate', accentBorder: 'border-t-blue-400', dot: 'bg-blue-400' },
  { title: 'FastAPI Gateway', sub: 'Orchestration Layer', description: 'Authenticated requests route through the orchestrator, enforcing policies and real-time session state.', icon: Server, color: 'from-indigo-600 to-blue-slate', accentBorder: 'border-t-indigo-400', dot: 'bg-indigo-400' },
  { title: 'Background Jobs', sub: 'FastAPI Workers', description: 'Clinical workloads are scheduled and executed by FastAPI background workers, keeping the UI responsive.', icon: Cpu, color: 'from-amber-600 to-orange-500', accentBorder: 'border-t-amber-400', dot: 'bg-amber-400' },
  { title: 'HAN + LLM', sub: 'Neural Extraction', description: 'BioBERT-HAN and Groq inference extract entities, codes, and clinical insights from free text.', icon: Brain, color: 'from-fuchsia-600 to-purple-600', accentBorder: 'border-t-fuchsia-400', dot: 'bg-fuchsia-400' },
  { title: 'MongoDB Registry', sub: 'Trusted Clinical Store', description: 'Validated records persist with full audit trails, ICD-11 codes, and role provenance.', icon: Database, color: 'from-emerald-600 to-teal-600', accentBorder: 'border-t-emerald-400', dot: 'bg-emerald-400' },
];

export const ArchitectureHighlight: React.FC = () => {
  const pipelineRef = useRef<HTMLDivElement>(null);
  const inView = useInView(pipelineRef, { once: true });

  return (
    <section id="architecture" className="py-32 lg:py-40 relative overflow-hidden bg-light-cyan border-b border-cool-steel">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-20">
          <div className="inline-flex items-center gap-3 px-4 py-2 border border-blue-slate/20 bg-blue-slate/5 text-[10px] font-black uppercase tracking-[0.3em] text-blue-slate mb-8">
            Live Architecture Flow
          </div>
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            System Architecture
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
            From note capture to validated clinical registry — every stage animated and observable.
          </p>
        </motion.div>

        {/* Desktop pipeline */}
        <div ref={pipelineRef} className="hidden lg:block relative mb-16">
          <div className="absolute top-[3.25rem] left-[8%] right-[8%] h-0.5 bg-cool-steel/20 z-0" />
          <motion.div
            className="absolute top-[3.25rem] left-[8%] h-0.5 bg-gradient-to-r from-blue-400 via-fuchsia-400 to-emerald-400 z-10 origin-left"
            style={{ width: '84%' }}
            initial={{ scaleX: 0 }}
            animate={inView ? { scaleX: 1 } : {}}
            transition={{ duration: 1.5, ease: 'easeInOut', delay: 0.2 }}
          />
          {inView && (
            <motion.div
              className="absolute top-[calc(3.25rem-4px)] z-20 w-2.5 h-2.5 bg-blue-slate rounded-full shadow-[0_0_12px_rgba(92,107,115,0.8)]"
              animate={{ left: ['8%', '90%', '8%'] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 1.6 }}
            />
          )}
          <div className="grid grid-cols-5 gap-4 relative z-20">
            {stages.map((stage, index) => {
              const Icon = stage.icon;
              return (
                <motion.div key={stage.title} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.12 }} viewport={{ once: true }} className="flex flex-col items-center text-center group">
                  <motion.div whileHover={{ scale: 1.12 }} className={`w-14 h-14 bg-gradient-to-br ${stage.color} flex items-center justify-center shadow-xl border-4 border-white mb-6 z-10`}>
                    <Icon className="h-6 w-6 text-white" />
                  </motion.div>
                  <span className="text-[9px] font-black uppercase tracking-[0.3em] text-blue-slate/40 mb-3">Step 0{index + 1}</span>
                  <div className={`w-full bg-white border border-cool-steel/60 border-t-2 ${stage.accentBorder} p-5 shadow-md group-hover:shadow-xl transition-all duration-300 group-hover:-translate-y-1`}>
                    <h3 className="text-sm font-display font-black uppercase tracking-tight text-jet-black mb-1">{stage.title}</h3>
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-blue-slate/50 mb-3">{stage.sub}</p>
                    <p className="text-[11px] text-text-secondary leading-relaxed">{stage.description}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Mobile: vertical timeline */}
        <div className="lg:hidden relative mb-16">
          <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-400 via-fuchsia-400 to-emerald-400" />
          <div className="space-y-6 pl-2">
            {stages.map((stage, index) => {
              const Icon = stage.icon;
              return (
                <motion.div key={stage.title} initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.08 }} viewport={{ once: true }} className="flex gap-5">
                  <div className={`flex-shrink-0 w-10 h-10 bg-gradient-to-br ${stage.color} flex items-center justify-center border-4 border-white shadow-lg z-10`}>
                    <Icon className="h-4 w-4 text-white" />
                  </div>
                  <div className="flex-1 bg-white border border-cool-steel/60 p-6 shadow-sm">
                    <p className="text-[9px] font-black uppercase tracking-[0.3em] text-blue-slate/40 mb-1">Step 0{index + 1} · {stage.sub}</p>
                    <h3 className="text-xl font-display font-black uppercase tracking-tight text-jet-black mb-2">{stage.title}</h3>
                    <p className="text-sm text-text-secondary leading-relaxed">{stage.description}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center">
          <a href="/login">
            <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }} className="px-14 py-5 bg-jet-black text-light-cyan text-sm font-black uppercase tracking-widest hover:bg-blue-slate transition-colors shadow-xl">
              Explore the Workflow →
            </motion.button>
          </a>
        </motion.div>
      </div>
    </section>
  );
};
