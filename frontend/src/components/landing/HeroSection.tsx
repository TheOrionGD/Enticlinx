import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'motion/react';
import { ArrowRight, Zap, Shield, Brain } from 'lucide-react';

// Count-up hook
function useCountUp(target: number, duration = 2000, start = false) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!start) return;
    let startTime: number | null = null;
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setValue(Math.floor(ease * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration, start]);
  return value;
}

const stats = [
  { value: 2400, suffix: '+', label: 'Clinical Sequences', color: 'text-jet-black' },
  { value: 99, suffix: '.2%', label: 'NER Precision', color: 'text-blue-slate' },
  { value: 320, suffix: 'ms', label: 'Avg. Latency', color: 'text-jet-black' },
  { value: 100, suffix: '%', label: 'HIPAA Compliant', color: 'text-success-green' },
];

const WORDS = ['Clinical Intelligence', 'Entity Extraction', 'ICD-11 Mapping', 'Medical NLP'];

// Dot-grid SVG background
const DotGrid: React.FC = () => (
  <svg
    className="absolute inset-0 w-full h-full opacity-[0.035] pointer-events-none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <pattern id="dot-grid" x="0" y="0" width="32" height="32" patternUnits="userSpaceOnUse">
        <circle cx="1.5" cy="1.5" r="1.5" fill="#5c6b73" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#dot-grid)" />
  </svg>
);

const StatItem: React.FC<{ stat: typeof stats[0]; started: boolean }> = ({ stat, started }) => {
  const count = useCountUp(stat.value, 2200, started);
  return (
    <div className="text-center group">
      <p className={`text-4xl lg:text-5xl font-display font-black tabular-nums ${stat.color}`}>
        {count.toLocaleString()}{stat.suffix}
      </p>
      <p className="text-[9px] font-black uppercase tracking-[0.35em] text-blue-slate/60 mt-2">
        {stat.label}
      </p>
    </div>
  );
};

export const HeroSection: React.FC = () => {
  const [wordIndex, setWordIndex] = useState(0);
  const [displayed, setDisplayed] = useState('');
  const [deleting, setDeleting] = useState(false);
  const statsRef = useRef<HTMLDivElement>(null);
  const statsInView = useInView(statsRef, { once: true });

  // Typewriter effect
  useEffect(() => {
    const currentWord = WORDS[wordIndex];
    let timeout: ReturnType<typeof setTimeout>;

    if (!deleting && displayed.length < currentWord.length) {
      timeout = setTimeout(() => setDisplayed(currentWord.slice(0, displayed.length + 1)), 60);
    } else if (!deleting && displayed.length === currentWord.length) {
      timeout = setTimeout(() => setDeleting(true), 2000);
    } else if (deleting && displayed.length > 0) {
      timeout = setTimeout(() => setDisplayed(displayed.slice(0, -1)), 35);
    } else if (deleting && displayed.length === 0) {
      setDeleting(false);
      setWordIndex((i) => (i + 1) % WORDS.length);
    }
    return () => clearTimeout(timeout);
  }, [displayed, deleting, wordIndex]);

  return (
    <section
      id="hero"
      className="min-h-screen flex items-center justify-center relative overflow-hidden bg-light-cyan pt-20"
    >
      {/* Dot grid */}
      <DotGrid />

      {/* Gradient blobs */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 -left-32 w-[500px] h-[500px] bg-light-blue/40 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 -right-32 w-[400px] h-[400px] bg-blue-slate/10 rounded-full blur-[80px]" />
        <div className="absolute inset-0 scanline opacity-10" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8 w-full">

        {/* Top badges */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-wrap gap-2 justify-center mb-10"
        >
          {[
            { icon: Brain, text: 'HAN NLP', color: 'bg-blue-slate/10 border-blue-slate/30 text-blue-slate' },
            { icon: Zap, text: 'Groq Inference', color: 'bg-cool-steel/10 border-cool-steel/40 text-cool-steel' },
            { icon: Shield, text: 'Session Auth', color: 'bg-success-green/10 border-success-green/30 text-success-green' },
          ].map(({ icon: Icon, text, color }) => (
            <span
              key={text}
              className={`inline-flex items-center gap-2 px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] border ${color}`}
            >
              <Icon className="w-3 h-3" />
              {text}
            </span>
          ))}
        </motion.div>

        {/* Headline with typewriter */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="text-center mb-8"
        >
          <h1 className="text-6xl lg:text-8xl xl:text-9xl font-display font-black uppercase tracking-tighter leading-[0.88] text-jet-black drop-shadow-sm">
            Enticlinx
            <br />
            <span className="bg-gradient-to-br from-blue-slate via-jet-black to-blue-slate bg-clip-text text-transparent">
              Clinical Intelligence
            </span>
            <br />
            <span className="text-4xl lg:text-5xl xl:text-6xl tracking-[0.05em] font-light text-cool-steel">
              Secure Note-to-Code Workflow
            </span>
          </h1>
        </motion.div>

        {/* Typewriter subtitle */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-center mb-6"
        >
          <div className="inline-flex items-center gap-2 text-2xl lg:text-3xl font-display font-black text-blue-slate/80 min-h-[1.5em]">
            <span>{displayed}</span>
            <span className="w-0.5 h-7 bg-blue-slate animate-pulse inline-block" />
          </div>
        </motion.div>

        {/* Description */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="text-lg lg:text-xl font-medium text-text-secondary max-w-2xl mx-auto mb-12 leading-relaxed text-center"
        >
          Transform unstructured clinical narratives into{' '}
          <strong className="text-jet-black">structured medical intelligence</strong> with
          session-authenticated workflows, BioBERT-HAN extraction, and ICD-11 semantic mapping.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6 }}
          className="flex flex-col sm:flex-row gap-5 justify-center items-center mb-20"
        >
          <Link to="/login">
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              className="flex items-center gap-3 px-12 py-5 bg-jet-black text-light-cyan text-sm font-black uppercase tracking-widest shadow-xl hover:bg-blue-slate transition-colors duration-300 group"
            >
              Launch Console
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </motion.button>
          </Link>
          <a href="#live-preview">
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              className="flex items-center gap-3 px-12 py-5 bg-transparent text-jet-black text-sm font-black uppercase tracking-widest border-2 border-jet-black hover:border-blue-slate hover:text-blue-slate transition-colors duration-300"
            >
              See Live Demo
            </motion.button>
          </a>
        </motion.div>

        {/* Count-up stats */}
        <motion.div
          ref={statsRef}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-8 border-y-2 border-cool-steel/20 py-10 mb-20"
        >
          {stats.map((stat) => (
            <StatItem key={stat.label} stat={stat} started={statsInView} />
          ))}
        </motion.div>

        {/* Hero demo cards */}
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.8 }}
          className="grid lg:grid-cols-2 gap-6 max-w-5xl mx-auto"
        >
          {/* Input card */}
          <div className="bg-white border border-cool-steel shadow-xl border-t-4 border-t-blue-slate hover:-translate-y-1 transition-transform duration-300">
            <div className="px-8 py-5 border-b border-cool-steel/30 flex items-center gap-3">
              <div className="w-2.5 h-2.5 bg-red-400 rounded-full" />
              <div className="w-2.5 h-2.5 bg-warning-amber rounded-full" />
              <div className="w-2.5 h-2.5 bg-success-green rounded-full" />
              <span className="ml-2 text-[10px] font-black uppercase tracking-widest text-blue-slate/50">
                CLINICAL NARRATIVE INPUT
              </span>
            </div>
            <div className="p-8">
              <p className="font-mono text-sm leading-8 text-text-secondary">
                Patient presents with{' '}
                <mark className="bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.5 font-black text-[10px] uppercase tracking-wide not-italic">
                  acute bronchitis
                </mark>
                . Prescribed{' '}
                <mark className="bg-light-blue/50 text-jet-black border border-blue-slate/20 px-1.5 py-0.5 font-black text-[10px] uppercase tracking-wide not-italic">
                  azithromycin 500mg
                </mark>{' '}
                for 5 days. History of{' '}
                <mark className="bg-cool-steel/15 text-cool-steel border border-cool-steel/30 px-1.5 py-0.5 font-black text-[10px] uppercase tracking-wide not-italic">
                  type 2 diabetes
                </mark>{' '}
                managed with metformin.
              </p>
              <div className="mt-8 pt-6 border-t border-cool-steel/20 flex items-center gap-3">
                <div className="h-2 w-2 bg-success-green rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
                <span className="text-[9px] font-black uppercase tracking-[0.3em] text-blue-slate/60">
                  BACKGROUND WORKER ACTIVE • SESSION AUTHENTICATED
                </span>
              </div>
            </div>
          </div>

          {/* Output card */}
          <div className="bg-white border border-cool-steel shadow-xl border-t-4 border-t-success-green hover:-translate-y-1 transition-transform duration-300">
            <div className="px-8 py-5 border-b border-cool-steel/30 flex items-center gap-3">
              <div className="w-2.5 h-2.5 bg-success-green rounded-full animate-pulse" />
              <span className="ml-2 text-[10px] font-black uppercase tracking-widest text-blue-slate/50">
                ENTITY GRAPH OUTPUT
              </span>
            </div>
            <div className="p-8 space-y-4">
              {[
                { type: 'Diagnosis', value: 'Bronchitis (J20.9)', dot: 'bg-red-500', text: 'text-red-700' },
                { type: 'Medication', value: 'Azithromycin 500mg', dot: 'bg-jet-black', text: 'text-jet-black' },
                { type: 'Condition', value: 'Diabetes (E11.9)', dot: 'bg-cool-steel', text: 'text-cool-steel' },
              ].map((item) => (
                <div
                  key={item.type}
                  className="flex items-center gap-4 p-4 bg-light-cyan/50 border border-cool-steel/20 hover:border-blue-slate/30 transition-colors group"
                >
                  <div className={`w-2 h-2 ${item.dot} rounded-full flex-shrink-0`} />
                  <span className={`font-mono text-[9px] uppercase tracking-[0.25em] font-black ${item.text} flex-shrink-0 w-20`}>
                    {item.type}
                  </span>
                  <span className="ml-auto font-mono text-xs font-black text-jet-black uppercase tracking-tight">
                    {item.value}
                  </span>
                </div>
              ))}
              <div className="pt-4 border-t border-cool-steel/20 flex justify-between items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-blue-slate/50">
                  Semantic Engine
                </span>
                <span className="text-[9px] font-black uppercase tracking-widest bg-success-green/10 text-success-green px-2 py-1 border border-success-green/20">
                  ICD-11 Verified ✓
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
