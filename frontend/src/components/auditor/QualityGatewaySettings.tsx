import { BrainCircuit, Sliders, AlertTriangle } from 'lucide-react';
import { useState } from 'react';

interface QualityGatewayProps {
  threshold: number;
  setThreshold: (val: number) => void;
  escalateIcd: boolean;
  setEscalateIcd: (val: boolean) => void;
  escalateLow: boolean;
  setEscalateLow: (val: boolean) => void;
  doubleSignoff: boolean;
  setDoubleSignoff: (val: boolean) => void;
}

export const QualityGatewaySettings = ({
  threshold,
  setThreshold,
  escalateIcd,
  setEscalateIcd,
  escalateLow,
  setEscalateLow,
  doubleSignoff,
  setDoubleSignoff
}: QualityGatewayProps) => {

  return (
    <div className="bg-white border border-cool-steel p-6 space-y-6">
      <div className="flex justify-between items-center pb-4 border-b border-cool-steel">
        <h2 className="text-sm font-bold tracking-widest text-text-primary uppercase flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-jet-black" />
          Automated Quality Gateways
        </h2>
        <span className="text-[10px] font-bold text-jet-black uppercase tracking-widest bg-jet-black/10 px-2 py-1 border border-jet-black/30">
          Active
        </span>
      </div>

      <div className="space-y-6">
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-xs font-bold text-base-400 uppercase tracking-widest flex items-center gap-2">
              <Sliders className="h-4 w-4" /> Auto-Approval Confidence Threshold
            </label>
            <span className="text-lg font-display text-text-primary">{threshold}%</span>
          </div>
          <input 
            type="range" 
            min="80" 
            max="100" 
            value={threshold} 
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full appearance-none bg-light-cyan h-2 border border-cool-steel outline-none
                       [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:bg-jet-black cursor-pointer"
          />
          <p className="text-[10px] text-base-500 mt-2 uppercase tracking-wide leading-relaxed">
            Notes with an overall AI extraction confidence score above {threshold}% will bypass the human auditor review queue entirely, except for a 5% randomized continuous learning audit.
          </p>
        </div>

        <div className="h-px bg-cool-steel w-full" />

        <div>
          <label className="text-xs font-bold text-base-400 uppercase tracking-widest mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600" /> Edge Case Escalation Rules
          </label>
          <div className="space-y-3 mt-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input 
                type="checkbox" 
                checked={escalateIcd} 
                onChange={(e) => setEscalateIcd(e.target.checked)}
                className="sr-only peer" 
              />
              <div className="w-10 h-5 bg-cool-steel peer-focus:outline-none peer-checked:bg-red-600/20 relative before:inline-block before:w-4 before:h-4 before:bg-base-500 before:absolute before:left-0.5 before:bottom-0.5 peer-checked:before:translate-x-5 peer-checked:before:bg-red-600 transition-all border border-cool-steel peer-checked:border-red-600/50"></div>
              <span className="text-sm font-bold text-base-400 peer-checked:text-text-primary tracking-wider transition-colors">Force-escalate ICD-10 Conflicts</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input 
                type="checkbox" 
                checked={escalateLow} 
                onChange={(e) => setEscalateLow(e.target.checked)}
                className="sr-only peer" 
              />
              <div className="w-10 h-5 bg-cool-steel peer-focus:outline-none peer-checked:bg-red-600/20 relative before:inline-block before:w-4 before:h-4 before:bg-base-500 before:absolute before:left-0.5 before:bottom-0.5 peer-checked:before:translate-x-5 peer-checked:before:bg-red-600 transition-all border border-cool-steel peer-checked:border-red-600/50"></div>
              <span className="text-sm font-bold text-base-400 peer-checked:text-text-primary tracking-wider transition-colors">Force-escalate Low Frequency Codes (&lt;0.1%)</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input 
                type="checkbox" 
                checked={doubleSignoff} 
                onChange={(e) => setDoubleSignoff(e.target.checked)}
                className="sr-only peer" 
              />
              <div className="w-10 h-5 bg-cool-steel peer-focus:outline-none peer-checked:bg-red-600/20 relative before:inline-block before:w-4 before:h-4 before:bg-base-500 before:absolute before:left-0.5 before:bottom-0.5 peer-checked:before:translate-x-5 peer-checked:before:bg-red-600 transition-all border border-cool-steel peer-checked:border-red-600/50"></div>
              <span className="text-sm font-bold text-base-400 peer-checked:text-text-primary tracking-wider transition-colors">Require 2x Auditor Sign-off for Critical Escalations</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

