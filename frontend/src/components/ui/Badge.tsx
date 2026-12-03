import React from 'react';
import { cn } from '../../lib/utils';
import { EntityType } from '../../types';
import { useConstantsStore } from '../../store/constantsStore';

interface BadgeProps {
  children: React.ReactNode;
  variant?: EntityType | 'admin' | 'clinician' | 'auditor' | 'pending' | 'processed' | 'error' | 'default' | 'success' | 'processing' | 'outline';
  className?: string;
}

export const Badge = ({ children, variant = 'default', className }: BadgeProps) => {
  const { roles, entityColors } = useConstantsStore();

  const baseVariants: Record<string, string> = {
    [roles.ADMIN || 'admin']: 'bg-blue-slate text-cool-steel border-jet-black/30 font-bold',
    [roles.CLINICIAN || 'doctor']: 'bg-light-blue text-jet-black border-blue-slate/30',
    [roles.AUDITOR || 'auditor']: 'bg-cool-steel text-jet-black border-cool-steel/30',
    pending: 'bg-light-cyan text-text-secondary border-cool-steel',
    processed: 'bg-blue-slate/10 text-jet-black border-blue-slate/30',
    success: 'bg-blue-slate/20 text-jet-black border-blue-slate/40',
    error: 'bg-red-500/10 text-red-600 border-red-500/20',
    processing: 'bg-light-blue animate-pulse text-jet-black border-blue-slate/20',
    outline: 'bg-transparent text-text-primary border-cool-steel',
    default: 'bg-light-cyan text-text-secondary border-cool-steel',
  };

  const variants = { ...entityColors, ...baseVariants };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-element border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.15em]',
        variants[variant as string] || variants.default,
        className
      )}
    >
      {children}
    </span>
  );
};

