import React from 'react';
import { Zap, Target, Info, Activity } from 'lucide-react';
import { motion } from 'motion/react';
import { Entity } from '../../types';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { ConfidenceMeter } from './ConfidenceMeter';

interface ExplainabilityPanelProps {
  entity: Entity;
}

export const ExplainabilityPanel: React.FC<ExplainabilityPanelProps> = ({ entity }) => {
  return (
    <Card className="p-8 border-base-800 bg-base-900/50 relative overflow-hidden panel-clinical">
      <div className="absolute top-0 right-0 p-4 opacity-5">
        <Activity className="h-24 w-24 text-clinical-accent" />
      </div>

      <div className="mb-8 flex items-center justify-between relative z-10">
        <Badge variant={entity.type}>{entity.type.toUpperCase()}</Badge>
        <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-clinical-accent">
          <Zap className="h-3 w-3" />
          Neural Inference Active
        </div>
      </div>

      <h2 className="text-3xl font-display font-medium text-ivory mb-8 tracking-tight relative z-10">
        "{entity.text}"
      </h2>

      <div className="space-y-6 relative z-10">
        <div className="bg-base-950 p-6 border border-base-800">
          <div className="flex items-center gap-2 text-[9px] font-bold text-base-600 uppercase tracking-[0.2em] mb-4">
            <Target className="h-3 w-3" />
            ICD-10 Classification
          </div>
          <p className="text-2xl font-display font-bold text-clinical-accent tracking-wider">
            {entity.icd10Code || 'N/A'}
          </p>
          <p className="text-xs text-warm-gray mt-2 leading-relaxed font-medium uppercase tracking-wide">
            {entity.icd10Description || 'No mapping available'}
          </p>
          
          <div className="mt-8">
            <ConfidenceMeter value={entity.confidence} />
          </div>
        </div>

        <div className="bg-base-950 p-6 border border-base-800 space-y-4">
          <div className="flex items-center gap-2 text-[9px] font-bold text-base-600 uppercase tracking-[0.2em] mb-1">
            <Info className="h-3 w-3" />
            Neural Attention Analysis
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[9px] font-bold text-base-700 uppercase tracking-widest">Similarity Score</p>
              <p className="text-sm font-display font-bold text-ivory">0.9842</p>
            </div>
            <div>
              <p className="text-[9px] font-bold text-base-700 uppercase tracking-widest">Model Version</p>
              <p className="text-sm font-display font-bold text-ivory">v1.2.4-PRO</p>
            </div>
          </div>

          <div className="pt-2">
            <p className="text-[9px] font-bold text-base-700 uppercase tracking-widest">Processed Timestamp</p>
            <p className="text-xs font-medium text-warm-gray">{new Date().toISOString()}</p>
          </div>

          <div className="mt-4 flex gap-1">
            {[...Array(5)].map((_, i) => (
              <motion.div 
                key={i}
                animate={{ opacity: [0.2, 0.5, 0.2] }}
                transition={{ duration: 3, delay: i * 0.3, repeat: Infinity }}
                className="h-1 w-4 bg-clinical-accent/20 rounded-none"
              />
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
};
