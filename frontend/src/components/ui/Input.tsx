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
        <label className="text-[10px] font-bold tracking-[0.2em] text-gold-dark uppercase">
          {label}
        </label>
      )}
      <input
        className={cn(
          "w-full bg-white border border-silver-medium px-4 py-3 text-sm font-medium text-text-primary placeholder:text-text-secondary focus:border-gold-medium/50 focus:ring-1 focus:ring-gold-medium/20 focus:outline-none transition-all rounded-none",
          error && "border-red-500/50 focus:border-red-500/50 focus:ring-red-500/20",
          className
        )}
        {...props}
      />
      {error && (
        <p className="text-[10px] font-bold text-red-600 uppercase tracking-wider">
          {error}
        </p>
      )}
    </div>
  );
};

