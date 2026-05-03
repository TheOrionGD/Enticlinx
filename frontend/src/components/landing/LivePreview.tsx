import React from 'react';
import { motion } from 'motion/react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Play, ChevronRight, CheckCircle } from 'lucide-react';

export const LivePreview: React.FC = () => {
  return (
    <section id="live-preview" className="py-32 bg-white relative overflow-hidden border-b border-cool-steel">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-jet-black via-blue-slate to-jet-black bg-clip-text text-transparent mb-6">
            Live System Preview
          </h2>
          <p className="text-xl font-medium text-text-secondary max-w-3xl mx-auto leading-relaxed">
            See EntityEase extract structured data from real clinical text in real-time.
          </p>
        </motion.div>

        {/* Live demo mockup */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="grid lg:grid-cols-2 gap-12 items-start max-w-6xl mx-auto relative"
        >
          {/* Left: Processing UI */}
          <div className="space-y-6 lg:sticky lg:top-32 lg:self-start">
            {/* Header */}
            <div className="bg-white border border-cool-steel p-8 rounded-none shadow-xl border-t-2 border-t-blue-slate/20">
              <div className="flex items-center gap-4 mb-8">
                <div className="flex -space-x-1.5">
                  <div className="w-3 h-3 bg-red-400 rounded-none animate-bounce [animation-delay:-0.2s]" />
                  <div className="w-3 h-3 bg-blue-slate rounded-none animate-bounce" />
                  <div className="w-3 h-3 bg-cool-steel rounded-none animate-bounce [animation-delay:0.2s]" />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <Badge variant="outline" className="uppercase tracking-widest font-black text-[10px] border-blue-slate text-jet-black">Processing</Badge>
                    <span className="text-[10px] font-black uppercase tracking-widest text-text-secondary">Job ID: ASYNC-DOC-942</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-text-secondary font-medium">
                    <span>Started 12s ago</span>
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                    <span>Worker Node 01</span>
                  </div>
                </div>
              </div>

              {/* Progress */}
              <div className="space-y-5">
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-text-secondary">
                  <span>Transformer Tokenization</span>
                  <CheckCircle className="h-4 w-4 text-green-600" />
                </div>
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-jet-black">
                  <span>HAN Sentence Analysis</span>
                  <div className="w-24 h-1 bg-blue-slate/10 rounded-none overflow-hidden border border-blue-slate/20">
                    <div className="w-full h-full bg-blue-slate shadow-[0_0_8px_rgba(255,215,0,0.5)]" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-text-secondary">
                  <span>Semantic ICD-11 Mapping</span>
                  <div className="w-24 h-1 bg-blue-slate/10 rounded-none overflow-hidden border border-blue-slate/20">
                    <div className="w-1/2 h-full bg-blue-slate/40" />
                  </div>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="bg-white border border-cool-steel p-6 rounded-none flex gap-4 shadow-lg">
              <Button size="sm" className="flex-1 uppercase tracking-widest font-black bg-blue-slate text-cool-steel hover:bg-jet-black hover:text-white transition-all shadow-md">
                <Play className="h-4 w-4 mr-2" />
                Process Note
              </Button>
              <Button variant="outline" size="sm" className="flex-1 uppercase tracking-widest font-black border-2 border-cool-steel text-cool-steel hover:border-blue-slate transition-all">
                Export JSON
              </Button>
            </div>
          </div>

          {/* Right: Entity highlighted text */}
          <div>
            <div className="bg-white border border-cool-steel p-8 lg:p-12 rounded-none mb-8 shadow-xl border-t-2 border-t-blue-slate/20">
              <h3 className="text-sm font-black uppercase tracking-[0.25em] text-jet-black mb-8 flex items-center gap-3">
                <div className="w-4 h-[2px] bg-blue-slate" />
                Clinical Intelligence Output
              </h3>
              <div className="bg-light-cyan/40 border border-cool-steel/30 p-8 rounded-none min-h-[400px] max-h-[500px] overflow-auto font-mono text-sm leading-relaxed text-text-primary">
                <div className="space-y-3">
                  <p>
                    <span className="text-text-secondary">Patient presents with </span>
                    <mark className="bg-red-50 text-red-700 border border-red-200 px-1 rounded-none font-black uppercase text-[10px] tracking-wider">
                      acute bronchitis
                    </mark>
                    <span className="text-text-secondary">. Chest X-ray performed.</span>
                  </p>
                  <p>
                    <span className="text-text-secondary">Prescribed </span>
                    <mark className="bg-light-blue/40 text-jet-black border border-blue-slate/20 px-1 rounded-none font-black uppercase text-[10px] tracking-wider">
                      azithromycin 500mg
                    </mark>
                    <span className="text-text-secondary"> for 5 days. </span>
                  </p>
                  <p>
                    <span className="text-text-secondary">History of </span>
                    <mark className="bg-cool-steel/20 text-cool-steel border border-cool-steel/30 px-1 rounded-none font-black uppercase text-[10px] tracking-wider">
                      type 2 diabetes
                    </mark>
                    <span className="text-text-secondary"> managed with metformin.</span>
                  </p>
                  <p className="text-text-secondary text-[10px] mt-10 pt-6 border-t border-cool-steel/30 flex justify-between items-center font-black uppercase tracking-widest">
                    <span>DYNAMIC ENTITY GRAPH GENERATED</span>
                    <span className="text-jet-black bg-blue-slate/10 px-2 py-0.5">ICD-11 COMPLIANT</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Structured output preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-cool-steel p-6 rounded-none shadow-lg border-t-2 border-t-red-600/20">
                <h4 className="font-black text-[10px] uppercase tracking-[0.2em] text-red-700 mb-6">Diagnoses (ICD-11)</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 bg-light-cyan/50 border border-light-cyan rounded-none">
                    <span className="font-mono text-xs font-black uppercase truncate mr-2">Bronchitis (J20.9)</span>
                    <CheckCircle className="h-3 w-3 text-red-700" />
                  </div>
                </div>
              </div>
              <div className="bg-white border border-cool-steel p-6 rounded-none shadow-lg border-t-2 border-t-blue-slate/20">
                <h4 className="font-black text-[10px] uppercase tracking-[0.2em] text-jet-black mb-6">Medications</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 bg-light-cyan/50 border border-light-cyan rounded-none">
                    <span className="font-mono text-xs font-black uppercase truncate mr-2">Azithromycin 500mg</span>
                    <CheckCircle className="h-3 w-3 text-jet-black" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

