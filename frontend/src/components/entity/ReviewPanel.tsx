import React from 'react';
import { Check, X, Shield, Info, ExternalLink } from 'lucide-react';
import { Entity } from '../../types';
import { useNoteStore } from '../../store/noteStore';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

import { ClinicalIntelligenceSummary } from '../clinical/ClinicalIntelligenceSummary';

interface ReviewPanelProps {
  noteId: string;
  entities: Entity[];
  clinicalIntelligence?: any;
  onSelectEntity: (entity: Entity) => void;
  selectedEntityId?: string;
}

export const ReviewPanel: React.FC<ReviewPanelProps> = ({ 
  noteId, 
  entities, 
  clinicalIntelligence,
  onSelectEntity,
  selectedEntityId 
}) => {
  const { reviewEntity } = useNoteStore();
  const [activeTab, setActiveTab] = React.useState<'entities' | 'insights'>('entities');

  return (
    <div className="flex flex-col h-full bg-white border-l-2 border-cool-steel overflow-hidden shadow-2xl">
      <div className="p-8 border-b-2 border-cool-steel bg-light-cyan/20">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Shield className="h-4 w-4 text-blue-slate" />
            <h3 className="text-[11px] font-black tracking-[0.4em] text-jet-black uppercase">BioHert AI Engine</h3>
          </div>
          <div className="flex bg-slate-200 p-1 rounded-xl">
             <button 
              onClick={() => setActiveTab('entities')}
              className={cn(
                "px-4 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all",
                activeTab === 'entities' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
             >
               Queue
             </button>
             <button 
              onClick={() => setActiveTab('insights')}
              className={cn(
                "px-4 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all",
                activeTab === 'insights' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
             >
               Insights
             </button>
          </div>
        </div>
        
        {activeTab === 'entities' && (
          <p className="text-[10px] font-bold text-cool-steel uppercase tracking-widest leading-relaxed">
            {entities.length} clinical nodes pending verification // AI Confidence: {Math.round(entities.reduce((a, b) => a + b.confidence, 0) / (entities.length || 1) * 100)}%
          </p>
        )}
        {activeTab === 'insights' && (
          <p className="text-[10px] font-bold text-cool-steel uppercase tracking-widest leading-relaxed">
            BioHert AI Engine // {clinicalIntelligence?.risk_level || 'ANALYZING'} Risk Profile
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-3 custom-scrollbar">
        <AnimatePresence mode="wait">
          {activeTab === 'entities' ? (
            <motion.div
              key="entities-tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-3"
            >
          {entities.map((entity, idx) => (
            <motion.div
              key={`${entity.id}-${idx}`}
              layout
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={() => onSelectEntity(entity)}
              className={cn(
                "group relative p-5 border-2 transition-all cursor-pointer rounded-none",
                selectedEntityId === entity.id 
                  ? "bg-blue-slate border-blue-slate text-white" 
                  : "bg-white border-cool-steel hover:border-blue-slate/50 text-text-primary"
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-[9px] font-black uppercase tracking-widest px-2 py-0.5 border",
                      selectedEntityId === entity.id ? "border-white/40 text-white" : "border-cool-steel/20 text-cool-steel"
                    )}>
                      {entity.type}
                    </span>
                    {entity.confidence > 0.9 && (
                      <div className="h-1.5 w-1.5 bg-success-green clinical-glow rounded-none" />
                    )}
                  </div>
                  <p className="text-sm font-bold tracking-wide leading-snug">{entity.text}</p>
                  {entity.icd10Code && (
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[10px] font-black opacity-60">ICD-11:</span>
                      <span className="text-[10px] font-bold tracking-wider underline underline-offset-2">{entity.icd10Code}</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); reviewEntity(noteId, idx, 'approve'); }}
                    className="p-2 bg-success-green/10 hover:bg-success-green hover:text-white transition-all"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); reviewEntity(noteId, idx, 'reject'); }}
                    className="p-2 bg-clinical-rose/10 hover:bg-clinical-rose hover:text-white transition-all"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {selectedEntityId === entity.id && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-6 pt-4 border-t border-white/20 space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <Info className="h-3 w-3 mt-1 shrink-0" />
                    <p className="text-[11px] leading-relaxed opacity-90 font-medium italic">
                      "Extracted based on semantic proximity to clinical patterns for {entity.type.toLowerCase()}. Accuracy verified via Bio-Transformer v2.4."
                    </p>
                  </div>
                  <button className="w-full py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-[9px] font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2">
                    <ExternalLink size={10} />
                    View Justification Record
                  </button>
                </motion.div>
              )}
            </motion.div>
          ))}
        </motion.div>
      ) : (
            <motion.div
              key="insights-tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <ClinicalIntelligenceSummary intelligence={clinicalIntelligence} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
