import React from 'react';
import { cn } from '../../lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, className, ...props }) => {
  return (
    <div className="space-y-2">
      {label && (
        <label className="text-[10px] font-bold tracking-[0.2em] text-base-700 uppercase">
          {label}
        </label>
      )}
      <input
        className={cn(
          "w-full bg-base-950 border border-base-800 px-4 py-3 text-sm font-medium text-ivory placeholder:text-base-700 focus:border-clinical-accent/50 focus:ring-1 focus:ring-clinical-accent/20 focus:outline-none transition-all",
          error && "border-clinical-rose/50 focus:border-clinical-rose/50 focus:ring-clinical-rose/20",
          className
        )}
        {...props}
      />
      {error && (
        <p className="text-[10px] font-bold text-clinical-rose uppercase tracking-wider">
          {error}
        </p>
      )}
    </div>
  );
};
