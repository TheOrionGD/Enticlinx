import React from 'react';
import { motion } from 'motion/react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Play, ChevronRight, CheckCircle } from 'lucide-react';

export const LivePreview: React.FC = () => {
  return (
    <section id="live-preview" className="py-32 bg-white relative overflow-hidden border-b border-silver-medium">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter bg-gradient-to-br from-gold-dark via-gold-medium to-gold-dark bg-clip-text text-transparent mb-6">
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
            <div className="bg-white border border-silver-medium p-8 rounded-none shadow-xl border-t-2 border-t-gold-medium/20">
              <div className="flex items-center gap-4 mb-8">
                <div className="flex -space-x-1.5">
                  <div className="w-3 h-3 bg-red-400 rounded-none animate-bounce [animation-delay:-0.2s]" />
                  <div className="w-3 h-3 bg-gold-medium rounded-none animate-bounce" />
                  <div className="w-3 h-3 bg-silver-dark rounded-none animate-bounce [animation-delay:0.2s]" />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <Badge variant="outline" className="uppercase tracking-widest font-black text-[10px] border-gold-medium text-gold-dark">Processing</Badge>
                    <span className="text-[10px] font-black uppercase tracking-widest text-text-secondary">Job ENEE-842-JB47K2</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-text-secondary font-medium">
                    <span>Started 2m ago</span>
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                    <span>3 workers active</span>
                  </div>
                </div>
              </div>

              {/* Progress */}
              <div className="space-y-5">
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-text-secondary">
                  <span>BioBERT Tokenization</span>
                  <CheckCircle className="h-4 w-4 text-green-600" />
                </div>
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-gold-dark">
                  <span>HAN Processing</span>
                  <div className="w-24 h-1 bg-gold-medium/10 rounded-none overflow-hidden border border-gold-medium/20">
                    <div className="w-4/5 h-full bg-gold-medium animate-pulse shadow-[0_0_8px_rgba(255,215,0,0.5)]" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-text-secondary opacity-50">
                  <span>ICD Mapping</span>
                  <div className="text-[10px] font-black text-silver-dark uppercase tracking-widest bg-silver-light px-2 py-0.5 border border-silver-medium">Pending</div>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="bg-white border border-silver-medium p-6 rounded-none flex gap-4 shadow-lg">
              <Button size="sm" className="flex-1 uppercase tracking-widest font-black bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-white transition-all shadow-md">
                <Play className="h-4 w-4 mr-2" />
                New Analysis
              </Button>
              <Button variant="outline" size="sm" className="flex-1 uppercase tracking-widest font-black border-2 border-silver-medium text-silver-dark hover:border-gold-medium transition-all">
                View Results
              </Button>
            </div>
          </div>

          {/* Right: Entity highlighted text */}
          <div>
            <div className="bg-white border border-silver-medium p-8 lg:p-12 rounded-none mb-8 shadow-xl border-t-2 border-t-gold-medium/20">
              <h3 className="text-sm font-black uppercase tracking-[0.25em] text-gold-dark mb-8 flex items-center gap-3">
                <div className="w-4 h-[2px] bg-gold-medium" />
                Clinical Note Processing
              </h3>
              <div className="bg-silver-light/40 border border-silver-medium/30 p-8 rounded-none min-h-[400px] max-h-[500px] overflow-auto font-mono text-sm leading-relaxed text-text-primary">
                <div className="space-y-3">
                  <p>
                    <span className="text-text-secondary">Patient JM, 58M presents with </span>
                    <mark className="bg-red-50 text-red-700 border border-red-200 px-1 rounded-none font-black uppercase text-[10px] tracking-wider">
                      persistent headache
                    </mark>
                    <span className="text-text-secondary"> 3/10 severity, frontal-temporal distribution.</span>
                  </p>
                  <p>
                    <span className="text-text-secondary">Reports history of </span>
                    <mark className="bg-gold-light/40 text-gold-dark border border-gold-medium/20 px-1 rounded-none font-black uppercase text-[10px] tracking-wider">
                      hypertension
                    </mark>
                    <span className="text-text-secondary"> managed with </span>
                    <mark className="bg-silver-medium/20 text-silver-dark border border-silver-medium/30 px-1 rounded-none font-black uppercase text-[10px] tracking-wider">
                      amlodipine 10mg daily
                    </mark>
                    <span className="text-text-secondary">.</span>
                  </p>
                  <p>
                    <span className="text-text-secondary">Surgical history significant for </span>
                    <mark className="bg-gold-medium/10 text-gold-dark border border-gold-medium/20 px-1 rounded-none font-black uppercase text-[10px] tracking-wider">
                      appendectomy 2018
                    </mark>
                    <span className="text-text-secondary">. No known medication allergies.</span>
                  </p>
                  <p className="text-text-secondary text-[10px] mt-10 pt-6 border-t border-silver-medium/30 flex justify-between items-center font-black uppercase tracking-widest">
                    <span>Extracted 2/15/2024 14:32:17</span>
                    <span className="text-gold-dark bg-gold-medium/10 px-2 py-0.5">97.4% CONF</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Structured output preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-silver-medium p-6 rounded-none shadow-lg border-t-2 border-t-red-600/20">
                <h4 className="font-black text-[10px] uppercase tracking-[0.2em] text-red-700 mb-6">Diagnoses</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 bg-silver-light/50 border border-silver-light rounded-none">
                    <span className="font-mono text-xs font-black uppercase truncate mr-2">Hypertension (I10)</span>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-1 bg-red-600/10 rounded-none overflow-hidden">
                        <div className="w-full h-full bg-red-600 animate-pulse" />
                      </div>
                      <span className="text-[10px] font-black text-red-700">98%</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-white border border-silver-medium p-6 rounded-none shadow-lg border-t-2 border-t-gold-medium/20">
                <h4 className="font-black text-[10px] uppercase tracking-[0.2em] text-gold-dark mb-6">Medications</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 bg-silver-light/50 border border-silver-light rounded-none">
                    <span className="font-mono text-xs font-black uppercase truncate mr-2">Amlodipine 10mg</span>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-3 w-3 text-gold-dark" />
                      <span className="text-[10px] font-black text-gold-dark">Active</span>
                    </div>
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

