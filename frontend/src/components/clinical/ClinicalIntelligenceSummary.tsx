import React from 'react';
import { Brain, ShieldCheck, Pill, Stethoscope, AlertTriangle } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

interface ClinicalIntelligenceSummaryProps {
  intelligence: {
    entities: {
      diagnoses: string[];
      symptoms: string[];
      medications: string[];
      procedures: string[];
      findings: string[];
      confidence_scores: Record<string, number>;
    };
    clinical_summary: string;
    risk_level: 'LOW' | 'MODERATE' | 'HIGH';
    recommendations: string[];
  } | null;
}

export const ClinicalIntelligenceSummary: React.FC<ClinicalIntelligenceSummaryProps> = ({ intelligence }) => {
  if (!intelligence) return null;

  const { risk_level, recommendations, icd11_mapping, clinical_markers, remedies } = intelligence as any;
  const entitiesExtracted = intelligence.entities?.diagnoses?.length || 0 + (intelligence.entities?.symptoms?.length || 0) + (intelligence.entities?.medications?.length || 0) + (intelligence.entities?.procedures?.length || 0);
  
  // Aggregate real entity texts
  const allEntityTexts = [
    ...(intelligence.entities?.diagnoses || []),
    ...(intelligence.entities?.symptoms || []),
    ...(intelligence.entities?.medications || []),
    ...(intelligence.entities?.procedures || [])
  ];

  return (
    <div className="space-y-4">
      <p className="text-[9px] font-black tracking-[0.2em] text-cool-steel uppercase">Extraction Sequence</p>
      
      <div className="p-5 border-2 border-blue-slate/20 bg-white relative overflow-hidden shadow-sm">
         <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-slate" />
         <p className="text-[11px] font-black text-jet-black uppercase tracking-wider mb-3">Entities Extracted: {allEntityTexts.length}</p>
         <div className="flex gap-3 items-center">
           <div className="h-1.5 w-1.5 bg-success-green rounded-full" />
           <p className="text-[9px] font-bold text-cool-steel uppercase tracking-widest leading-relaxed">
             {allEntityTexts.length > 0 
               ? (allEntityTexts.slice(0, 5).join(', ') + (allEntityTexts.length > 5 ? '...' : ''))
               : 'No significant entities found.'}
           </p>
         </div>
      </div>

      <div className="p-5 border-2 border-amber-500/20 bg-white relative overflow-hidden shadow-sm">
         <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500" />
         <p className="text-[11px] font-black text-jet-black uppercase tracking-wider mb-3">ICD-11 Mapping</p>
         <div className="flex gap-3 items-center">
           <div className="h-1.5 w-1.5 bg-success-green rounded-full" />
           <p className="text-[9px] font-bold text-cool-steel uppercase tracking-widest">
             {icd11_mapping?.primary_code || 'Pending...'}
             {icd11_mapping?.primary_code && ` (Confidence: ${Math.round((icd11_mapping?.confidence || 0) * 100)}%)`}
           </p>
         </div>
         {icd11_mapping?.all_mappings?.length > 1 && (
           <div className="mt-3 text-[9px] text-cool-steel uppercase font-medium">
             Secondary: {icd11_mapping.all_mappings.slice(1, 4).join(', ')}
           </div>
         )}
      </div>
      
      <div className="p-5 border-2 border-success-green/20 bg-white relative overflow-hidden shadow-sm">
         <div className="absolute left-0 top-0 bottom-0 w-1 bg-success-green" />
         <p className="text-[11px] font-black text-jet-black uppercase tracking-wider mb-3">Risk Level: {risk_level || 'ANALYZING'}</p>
         <div className="flex gap-3 items-center">
           <div className="h-1.5 w-1.5 bg-success-green rounded-full" />
           <p className="text-[9px] font-bold text-cool-steel uppercase tracking-widest">
             {risk_level ? 'Analysis Complete // Final Risk Stratification Assigned' : 'Evaluating clinical risk factors...'}
           </p>
         </div>
      </div>
      
      <div className="p-5 border-2 border-purple-500/20 bg-white relative overflow-hidden shadow-sm">
         <div className="absolute left-0 top-0 bottom-0 w-1 bg-purple-500" />
         <p className="text-[11px] font-black text-jet-black uppercase tracking-wider mb-3">Remedies Generated</p>
         <div className="flex gap-3 items-center">
           <div className="h-1.5 w-1.5 bg-success-green rounded-full" />
           <p className="text-[9px] font-bold text-cool-steel uppercase tracking-widest leading-relaxed">
             {remedies?.remedies?.length > 0 
               ? remedies.remedies.slice(0, 3).join(', ')
               : (recommendations?.length > 0 
                 ? recommendations.slice(0, 2).join(', ') 
                 : 'No specific remedies recommended.')}
           </p>
         </div>
      </div>
    </div>
  );
};
