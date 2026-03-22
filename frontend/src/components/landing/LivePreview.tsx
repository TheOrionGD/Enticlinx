import React from 'react';
import { motion } from 'motion/react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Play, ChevronRight, CheckCircle } from 'lucide-react';

export const LivePreview: React.FC = () => {
  return (
    <section id="live-preview" className="py-32 bg-base-950/50 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-24"
        >
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tight bg-gradient-to-r from-teal-400 to-clinical-accent bg-clip-text text-transparent mb-6">
            Live System Preview
          </h2>
          <p className="text-xl font-medium text-base-300/80 max-w-3xl mx-auto">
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
            <div className="panel-clinical p-8 rounded-2xl">
              <div className="flex items-center gap-4 mb-6">
                <div className="flex -space-x-2">
                  <div className="w-3 h-3 bg-green-400 rounded-full ring-2 ring-green-400/30 animate-bounce [animation-delay:-0.2s]" />
                  <div className="w-3 h-3 bg-yellow-400 rounded-full ring-2 ring-yellow-400/30 animate-bounce" />
                  <div className="w-3 h-3 bg-blue-400 rounded-full ring-2 ring-blue-400/30 animate-bounce [animation-delay:0.2s]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="success" className="uppercase tracking-wider font-bold">Processing</Badge>
                    <span className="text-xs font-bold uppercase tracking-wider text-clinical-accent">Job ENEE-842-JB47K2</span>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-base-500">
                    <span>Started 2m ago</span>
                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                    <span>3 workers active</span>
                  </div>
                </div>
              </div>

              {/* Progress */}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm font-mono uppercase tracking-wider text-base-500">
                  <span>BioBERT Tokenization</span>
                  <CheckCircle className="h-4 w-4 text-green-400" />
                </div>
                <div className="flex items-center justify-between text-sm font-mono uppercase tracking-wider text-clinical-accent">
                  <span>HAN Processing</span>
                  <div className="w-20 h-1.5 bg-clinical-accent/20 rounded-full overflow-hidden">
                    <div className="w-4/5 h-full bg-clinical-accent animate-pulse" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm font-mono uppercase tracking-wider text-base-500">
                  <span>ICD Mapping</span>
                  <div className="text-xs font-bold text-teal-400">Pending</div>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="panel-clinical p-6 rounded-2xl flex gap-4">
              <Button size="sm" className="flex-1 uppercase tracking-wider font-bold">
                <Play className="h-4 w-4 mr-2" />
                New Analysis
              </Button>
              <Button variant="ghost" size="sm" className="flex-1 uppercase tracking-wider font-bold">
                View Results
              </Button>
            </div>
          </div>

          {/* Right: Entity highlighted text */}
          <div>
            <div className="panel-clinical p-8 lg:p-12 rounded-3xl mb-8">
              <h3 className="text-lg font-bold uppercase tracking-wider text-teal-400 mb-6 flex items-center gap-3">
                Clinical Note Processing
              </h3>
              <div className="bg-base-950/70 border-2 border-base-800/50 backdrop-blur-sm p-8 rounded-2xl min-h-[400px] max-h-[500px] overflow-auto font-mono text-sm leading-relaxed">
                <div className="space-y-3">
                  <p>
                    <span className="text-base-300">Patient JM, 58M presents with </span>
                    <mark className="bg-clinical-rose/20 text-clinical-rose border border-clinical-rose/30 px-1 rounded font-bold">
                      persistent headache
                    </mark>
                    <span className="text-base-300"> 3/10 severity, frontal-temporal distribution.</span>
                  </p>
                  <p>
                    <span className="text-base-300">Reports history of </span>
                    <mark className="bg-clinical-amber/20 text-clinical-amber border border-clinical-amber/30 px-1 rounded font-bold">
                      hypertension
                    </mark>
                    <span className="text-base-300"> managed with </span>
                    <mark className="bg-clinical-slate/20 text-clinical-slate border border-clinical-slate/30 px-1 rounded font-bold">
                      amlodipine 10mg daily
                    </mark>
                    <span className="text-base-300">.</span>
                  </p>
                  <p>
                    <span className="text-base-300">Surgical history significant for </span>
                    <mark className="bg-clinical-teal/20 text-clinical-teal border border-clinical-teal/30 px-1 rounded font-bold">
                      appendectomy 2018
                    </mark>
                    <span className="text-base-300">. No known medication allergies.</span>
                  </p>
                  <p className="text-base-400 text-xs mt-6 pt-4 border-t border-base-800 flex justify-between items-center">
                    <span>Extracted 2/15/2024 14:32:17</span>
                    <span className="font-bold text-clinical-accent">97.4% Confidence</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Structured output preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="panel-clinical p-6 rounded-2xl">
                <h4 className="font-mono text-xs uppercase tracking-wider font-bold text-clinical-accent mb-4">Diagnoses</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 bg-base-950/50 rounded-xl">
                    <span className="font-mono text-sm">Hypertension (I10)</span>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1 bg-clinical-rose rounded-full overflow-hidden">
                        <div className="w-full h-full bg-clinical-rose animate-pulse" />
                      </div>
                      <span className="text-xs font-bold text-clinical-rose">98%</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="panel-clinical p-6 rounded-2xl">
                <h4 className="font-mono text-xs uppercase tracking-wider font-bold text-teal-400 mb-4">Medications</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 bg-base-950/50 rounded-xl">
                    <span className="font-mono text-sm">Amlodipine 10mg</span>
                    <div className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3 text-teal-400" />
                      <span className="text-xs font-bold text-teal-400">Active</span>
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
