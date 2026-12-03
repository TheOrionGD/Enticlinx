import React from 'react';
import { cn } from '../../lib/utils';

interface ConfidenceMeterProps {
  value: number;
  className?: string;
}

export const ConfidenceMeter: React.FC<ConfidenceMeterProps> = ({ value, className }) => {
  const percentage = Math.round(value * 100);
  
  const getColorClass = (val: number) => {
    if (val < 0.6) return 'bg-base-600';
    if (val < 0.8) return 'bg-clinical-amber/50';
    return 'bg-jet-black/50';
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex justify-between text-[10px] font-bold tracking-widest uppercase">
        <span className="text-base-600">Confidence Score</span>
        <span className={cn(
          value < 0.6 ? "text-base-600" : value < 0.8 ? "text-clinical-amber" : "text-jet-black"
        )}>
          {percentage}%
        </span>
      </div>
      <div className="h-1 w-full bg-light-cyan overflow-hidden rounded-none">
        <div 
          className={cn("h-full transition-all duration-700 ease-out", getColorClass(value))}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};

