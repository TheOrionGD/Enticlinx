import React from 'react';
import { cn } from '../../lib/utils';
import { EntityType } from '../../types';
import { ROLES } from '../../config/constants';

interface BadgeProps {
  children: React.ReactNode;
  variant?: EntityType | 'admin' | 'clinician' | 'auditor' | 'pending' | 'processed' | 'error' | 'default' | 'success' | 'processing';
  className?: string;
}

export const Badge = ({ children, variant = 'default', className }: BadgeProps) => {
  const variants: Record<string, string> = {
    PROBLEM: 'bg-clinical-rose/10 text-clinical-rose border-clinical-rose/20',
    SYMPTOM: 'bg-clinical-amber/10 text-clinical-amber border-clinical-amber/20',
    MEDICATION: 'bg-clinical-slate/10 text-clinical-slate border-clinical-slate/20',
    PROCEDURE: 'bg-clinical-teal/10 text-clinical-teal border-clinical-teal/20',
    ANATOMY: 'bg-clinical-violet/10 text-clinical-violet border-clinical-violet/20',
    [ROLES.ADMIN]: 'bg-clinical-accent text-ivory border-transparent font-bold',
    [ROLES.CLINICIAN]: 'bg-base-800 text-clinical-accent border-clinical-accent/30',
    [ROLES.AUDITOR]: 'bg-base-700 text-ivory border-base-600',
    pending: 'bg-base-800 text-warm-gray border-base-700',
    processed: 'bg-clinical-accent/10 text-clinical-accent border-clinical-accent/30',
    success: 'bg-clinical-teal/10 text-clinical-teal border-clinical-teal/20',
    error: 'bg-clinical-rose/10 text-clinical-rose border-clinical-rose/20',
    processing: 'bg-clinical-amber/10 text-clinical-amber border-clinical-amber/20',
    default: 'bg-base-800 text-warm-gray border-base-700',
  };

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
