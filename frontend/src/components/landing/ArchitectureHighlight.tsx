import React from 'react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { Shield, Server, Cpu, Brain, Database, Sparkles } from 'lucide-react';

const architectureSteps = [
  {
    title: 'Secure Intake',
    subtitle: 'Encrypted clinical capture',
    description: 'Patient notes and clinician input enter the system through RBAC-secured forms and protected channels.',
    icon: Shield,
    color: 'from-slate-900 to-blue-slate',
  },
  {
    title: 'Orchestration Layer',
    subtitle: 'FastAPI & API Gateway',
    description: 'Authenticated requests route through the orchestrator, enforcing policies and real-time session state.',
    icon: Server,
    color: 'from-blue-slate to-indigo-500',
  },
  {
    title: 'Async Queue',
    subtitle: 'Redis + Celery pipeline',
    description: 'Clinical workloads are queued, prioritized, and processed without blocking the UX.',
    icon: Cpu,
    color: 'from-amber-500 to-yellow-400',
  },
  {
    title: 'Neural Extraction',
    subtitle: 'HAN + Clinical LLM',
    description: 'Hierarchical attention and multimodal inference extract entities, codes, and insights from free text.',
    icon: Brain,
    color: 'from-fuchsia-500 to-purple-600',
  },
  {
    title: 'Trusted Registry',
    subtitle: 'MongoDB truth store',
    description: 'Validated clinical records are persisted with audit trails for secure access and analytics.',
    icon: Database,
    color: 'from-emerald-500 to-slate-900',
  },
];

export const ArchitectureHighlight: React.FC = () => {
  return (
    <section id="architecture" className="py-32 relative overflow-hidden bg-white border-b border-cool-steel">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="grid gap-16 lg:grid-cols-[0.9fr_1.1fr] items-center"
        >
          <div className="space-y-8">
            <div className="inline-flex items-center gap-3 rounded-full border border-blue-slate/10 bg-blue-slate/5 px-4 py-2 text-xs uppercase tracking-[0.4em] text-blue-slate font-black">
              Live architecture flow
            </div>
            <div>
              <h2 className="text-5xl lg:text-6xl font-display font-black uppercase tracking-tighter text-jet-black mb-6">
                From note capture to validated clinical registry
              </h2>
              <p className="text-lg leading-8 text-text-secondary max-w-2xl">
                EntityEase maps the clinical workflow as a live, animated data stream — from secure entry through orchestration, queue processing, neural extraction, and audit-ready storage.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm">
                <div className="flex items-center gap-3 text-blue-slate font-black uppercase tracking-[0.3em] text-xs mb-3">
                  <Sparkles className="w-4 h-4" />
                  Dynamic state-driven flow
                </div>
                <p className="text-sm leading-7 text-text-primary">
                  Every stage is animated to show how data is transformed, validated, and routed in real time — not just displayed as a static diagram.
                </p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm">
                <div className="flex items-center gap-3 text-blue-slate font-black uppercase tracking-[0.3em] text-xs mb-3">
                  <Shield className="w-4 h-4" />
                  Secure clinical trust
                </div>
                <p className="text-sm leading-7 text-text-primary">
                  Access control, audit logging, and encrypted transport are built into the flow so each transition is both visible and trusted.
                </p>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-950/5 p-10 shadow-2xl">
            <div className="absolute inset-x-0 top-6 h-[1px] bg-gradient-to-r from-transparent via-blue-slate/20 to-transparent" />
            <div className="relative grid gap-8">
              {architectureSteps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <motion.div
                    key={step.title}
                    initial={{ opacity: 0, x: index % 2 === 0 ? -40 : 40, y: 20 }}
                    whileInView={{ opacity: 1, x: 0, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: index * 0.1 }}
                    className="relative rounded-[2rem] border border-slate-200 bg-white/90 p-8 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3 mb-6">
                      <div className={`flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br ${step.color} text-white shadow-lg shadow-slate-900/10`}>
                        <Icon className="h-7 w-7" />
                      </div>
                      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.35em] font-black text-slate-500">
                        <span>Step {index + 1}</span>
                      </div>
                    </div>
                    <h3 className="text-2xl font-black text-jet-black mb-3">{step.title}</h3>
                    <p className="text-sm font-semibold uppercase text-blue-slate mb-2">{step.subtitle}</p>
                    <p className="text-sm leading-7 text-text-secondary">{step.description}</p>
                    {index < architectureSteps.length - 1 && (
                      <div className="absolute right-4 top-1/2 hidden h-px w-20 bg-slate-200 lg:block" />
                    )}
                  </motion.div>
                );
              })}
            </div>
            <motion.div
              className="pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-gradient-to-b from-blue-slate/40 via-transparent to-transparent"
              initial={{ height: 0 }}
              animate={{ height: '100%' }}
              transition={{ duration: 1.6, ease: 'easeOut' }}
            />
            <motion.div
              className="pointer-events-none absolute left-1/2 top-10 h-4 w-4 -translate-x-1/2 rounded-full bg-blue-slate shadow-[0_0_20px_rgba(59,130,246,0.35)]"
              animate={{ y: [0, 24, 0] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mt-20"
        >
          <Button size="lg" className="px-14 py-4 text-lg bg-blue-slate text-white hover:bg-jet-black transition-all shadow-xl">
            Explore the Workflow
          </Button>
        </motion.div>
      </div>
    </section>
  );
};

