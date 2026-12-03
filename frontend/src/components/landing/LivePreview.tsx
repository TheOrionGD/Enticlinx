import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, Loader2, Play, Download } from 'lucide-react';

const CLINICAL_TEXT =
  "Patient presents with acute bronchitis. Prescribed azithromycin 500mg for 5 days. History of type 2 diabetes managed with metformin. BP: 145/90 mmHg. Temperature: 38.2°C.";

type EntitySpan = {
  start: number;
  end: number;
  label: string;
  code: string;
  color: string;
  bg: string;
  border: string;
};

const ENTITIES: EntitySpan[] = [
  { start: 22, end: 37, label: 'Diagnosis', code: 'J20.9', color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
  { start: 51, end: 67, label: 'Medication', code: 'RxNorm:18631', color: 'text-jet-black', bg: 'bg-light-blue/50', border: 'border-blue-slate/20' },
  { start: 88, end: 102, label: 'Condition', code: 'E11.9', color: 'text-cool-steel', bg: 'bg-cool-steel/10', border: 'border-cool-steel/30' },
  { start: 118, end: 127, label: 'Medication', code: 'RxNorm:6809', color: 'text-jet-black', bg: 'bg-light-blue/50', border: 'border-blue-slate/20' },
];

const PIPELINE_STAGES = [
  { label: 'Transformer Tokenization', done: true },
  { label: 'HAN Sentence Encoding', done: true },
  { label: 'NER Tag Prediction', active: true },
  { label: 'Semantic ICD-11 Mapping', active: false },
  { label: 'Entity Graph Commit', active: false },
];

const OUTPUT_ENTITIES = [
  { type: 'Diagnosis', entity: 'Acute Bronchitis', code: 'J20.9', conf: '0.97', dot: 'bg-red-500' },
  { type: 'Medication', entity: 'Azithromycin 500mg', code: 'RxNorm:18631', conf: '0.99', dot: 'bg-jet-black' },
  { type: 'Condition', entity: 'Type 2 Diabetes', code: 'E11.9', conf: '0.95', dot: 'bg-cool-steel' },
  { type: 'Medication', entity: 'Metformin', code: 'RxNorm:6809', conf: '0.98', dot: 'bg-jet-black' },
  { type: 'Finding', entity: 'BP 145/90 mmHg', code: 'R03.0', conf: '0.91', dot: 'bg-warning-amber' },
];

export const LivePreview: React.FC = () => {
  const [charCount, setCharCount] = useState(0);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [stage, setStage] = useState(0);

  // Auto-start typing on mount
  useEffect(() => {
    const t = setTimeout(() => startDemo(), 1200);
    return () => clearTimeout(t);
  }, []);

  const startDemo = () => {
    setCharCount(0);
    setRunning(true);
    setDone(false);
    setStage(0);
  };

  useEffect(() => {
    if (!running) return;
    if (charCount < CLINICAL_TEXT.length) {
      const t = setTimeout(() => setCharCount((c) => c + 1), 28);
      return () => clearTimeout(t);
    } else {
      // Simulate pipeline stages
      let s = 0;
      const advance = () => {
        s++;
        setStage(s);
        if (s < PIPELINE_STAGES.length) {
          setTimeout(advance, 500);
        } else {
          setRunning(false);
          setDone(true);
        }
      };
      setTimeout(advance, 300);
    }
  }, [running, charCount]);

  const displayText = CLINICAL_TEXT.slice(0, charCount);

  // Render text with entity highlights
  const renderHighlighted = () => {
    if (!done) {
      return (
        <span className="font-mono text-sm text-text-secondary leading-8 whitespace-pre-wrap">
          {displayText}
          <span className="inline-block w-0.5 h-4 bg-blue-slate animate-pulse ml-0.5 align-middle" />
        </span>
      );
    }

    const parts: React.ReactNode[] = [];
    let cursor = 0;
    const sorted = [...ENTITIES].sort((a, b) => a.start - b.start);
    for (const ent of sorted) {
      if (cursor < ent.start) {
        parts.push(
          <span key={cursor} className="font-mono text-sm text-text-secondary">
            {CLINICAL_TEXT.slice(cursor, ent.start)}
          </span>
        );
      }
      parts.push(
        <mark
          key={ent.start}
          className={`font-mono text-[11px] font-black uppercase tracking-wide px-1.5 py-0.5 not-italic border ${ent.color} ${ent.bg} ${ent.border}`}
        >
          {CLINICAL_TEXT.slice(ent.start, ent.end)}
          <sup className="ml-1 text-[8px] font-black opacity-60">{ent.code}</sup>
        </mark>
      );
      cursor = ent.end;
    }
    if (cursor < CLINICAL_TEXT.length) {
      parts.push(
        <span key={cursor} className="font-mono text-sm text-text-secondary">
          {CLINICAL_TEXT.slice(cursor)}
        </span>
      );
    }
    return <span className="leading-8 whitespace-pre-wrap">{parts}</span>;
  };

  return (
    <section id="live-preview" className="py-32 lg:py-40 bg-white border-b border-cool-steel overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-20"
        >
          <div className="inline-flex items-center gap-3 px-4 py-2 border border-blue-slate/20 bg-blue-slate/5 text-[10px] font-black uppercase tracking-[0.3em] text-blue-slate mb-8">
            Interactive Demo
          </div>
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Live System Preview
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Watch Enticlinx extract structured entities from real clinical text in real time.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Left: Input + Pipeline */}
          <div className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            {/* Clinical input */}
            <div className="bg-white border border-cool-steel shadow-xl border-t-4 border-t-blue-slate">
              <div className="px-6 py-4 border-b border-cool-steel/30 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 bg-red-400 rounded-full" />
                    <div className="w-2.5 h-2.5 bg-warning-amber rounded-full" />
                    <div className="w-2.5 h-2.5 bg-success-green rounded-full" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-blue-slate/50">
                    Clinical Note Input
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-text-secondary">
                  {running ? (
                    <><Loader2 className="h-3 w-3 animate-spin text-blue-slate" /> Processing</>
                  ) : done ? (
                    <><CheckCircle className="h-3 w-3 text-success-green" /> Complete</>
                  ) : (
                    <span>Ready</span>
                  )}
                </div>
              </div>
              <div className="p-6 min-h-[160px] bg-light-cyan/30 font-mono text-sm leading-8 text-text-secondary">
                {renderHighlighted()}
              </div>
            </div>

            {/* Pipeline progress */}
            <div className="bg-white border border-cool-steel shadow-lg p-6">
              <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-slate/60 mb-5">
                Pipeline Status
              </h4>
              <div className="space-y-3">
                {PIPELINE_STAGES.map((s, i) => {
                  const isComplete = i < stage;
                  const isActive = i === stage && running;
                  return (
                    <div key={s.label} className="flex items-center gap-3">
                      <div className={`w-4 h-4 flex items-center justify-center flex-shrink-0 ${
                        isComplete ? 'bg-success-green' : isActive ? 'bg-blue-slate' : 'bg-cool-steel/20 border border-cool-steel/40'
                      }`}>
                        {isComplete && <CheckCircle className="h-3 w-3 text-white" />}
                        {isActive && <Loader2 className="h-3 w-3 text-white animate-spin" />}
                      </div>
                      <div className="flex-1 h-1 bg-cool-steel/10 rounded-none overflow-hidden">
                        <motion.div
                          className="h-full bg-blue-slate"
                          animate={{ width: isComplete ? '100%' : isActive ? '60%' : '0%' }}
                          transition={{ duration: 0.4 }}
                        />
                      </div>
                      <span className={`text-[10px] font-black uppercase tracking-wider w-48 text-right ${
                        isComplete ? 'text-success-green' : isActive ? 'text-jet-black' : 'text-text-secondary'
                      }`}>
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Replay button */}
            <div className="flex gap-4">
              <button
                onClick={startDemo}
                disabled={running}
                className="flex-1 flex items-center justify-center gap-2 py-4 bg-jet-black text-light-cyan text-[11px] font-black uppercase tracking-widest hover:bg-blue-slate transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="h-4 w-4" />
                {running ? 'Processing...' : 'Run Again'}
              </button>
              <button
                disabled={!done}
                className="flex items-center gap-2 px-6 py-4 border-2 border-cool-steel text-cool-steel text-[11px] font-black uppercase tracking-widest hover:border-blue-slate hover:text-jet-black transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Download className="h-4 w-4" />
                Export
              </button>
            </div>
          </div>

          {/* Right: Entity output */}
          <div>
            <div className="bg-white border border-cool-steel shadow-xl border-t-4 border-t-success-green mb-6">
              <div className="px-6 py-4 border-b border-cool-steel/30 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-blue-slate/50">
                  Clinical Intelligence Output
                </span>
                {done && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="text-[9px] font-black uppercase tracking-widest bg-success-green/10 text-success-green px-2 py-1 border border-success-green/20"
                  >
                    ICD-11 Verified ✓
                  </motion.span>
                )}
              </div>
              <div className="p-6 space-y-3 min-h-[280px]">
                <AnimatePresence>
                  {done &&
                    OUTPUT_ENTITIES.map((ent, i) => (
                      <motion.div
                        key={ent.entity}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="flex items-center gap-3 p-4 bg-light-cyan/50 border border-cool-steel/20 hover:border-blue-slate/30 transition-colors group"
                      >
                        <div className={`w-2 h-2 ${ent.dot} rounded-full flex-shrink-0`} />
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-blue-slate/60 w-16 flex-shrink-0">
                          {ent.type}
                        </span>
                        <span className="font-mono text-xs font-black text-jet-black flex-1 uppercase tracking-tight">
                          {ent.entity}
                        </span>
                        <span className="font-mono text-[9px] text-blue-slate/60 bg-blue-slate/5 px-2 py-0.5 border border-blue-slate/10">
                          {ent.code}
                        </span>
                        <span className="text-[9px] font-black text-success-green tabular-nums">
                          {ent.conf}
                        </span>
                      </motion.div>
                    ))}
                  {!done && (
                    <div className="flex items-center justify-center h-[200px]">
                      <div className="text-center">
                        <Loader2 className="h-8 w-8 animate-spin text-cool-steel/40 mx-auto mb-3" />
                        <p className="text-[10px] font-black uppercase tracking-widest text-cool-steel/40">
                          {running ? 'Extracting entities...' : 'Awaiting input'}
                        </p>
                      </div>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* JSON preview */}
            {done && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-jet-black border border-jet-black shadow-2xl"
              >
                <div className="px-6 py-3 border-b border-white/10 flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 bg-red-500/60 rounded-full" />
                    <div className="w-2 h-2 bg-yellow-500/60 rounded-full" />
                    <div className="w-2 h-2 bg-green-500/60 rounded-full" />
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-widest text-white/30">
                    entity_graph.json
                  </span>
                </div>
                <pre className="p-6 text-[10px] font-mono text-success-green/90 overflow-auto max-h-48 leading-6">
{`{
  "note_id": "ASYNC-DOC-942",
  "entities": [
    { "type": "Diagnosis",
      "text": "acute bronchitis",
      "icd11": "J20.9",
      "confidence": 0.97 },
    { "type": "Medication",
      "text": "azithromycin 500mg",
      "rxnorm": "18631",
      "confidence": 0.99 },
    { "type": "Condition",
      "text": "type 2 diabetes",
      "icd11": "E11.9",
      "confidence": 0.95 }
  ],
  "status": "ICD11_VERIFIED"
}`}
                </pre>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
