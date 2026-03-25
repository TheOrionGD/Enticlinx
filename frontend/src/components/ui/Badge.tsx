import React from 'react';
import { cn } from '../../lib/utils';
import { EntityType } from '../../types';
import { ROLES } from '../../config/constants';

interface BadgeProps {
  children: React.ReactNode;
  variant?: EntityType | 'admin' | 'clinician' | 'auditor' | 'pending' | 'processed' | 'error' | 'default' | 'success' | 'processing' | 'outline';
  className?: string;
}

export const Badge = ({ children, variant = 'default', className }: BadgeProps) => {
  const variants: Record<string, string> = {
    PROBLEM: 'bg-red-500/5 text-red-600 border-red-500/20',
    SYMPTOM: 'bg-gold-medium/10 text-gold-dark border-gold-medium/20',
    MEDICATION: 'bg-silver-medium/10 text-text-secondary border-silver-medium/30',
    PROCEDURE: 'bg-gold-light text-gold-dark border-gold-medium/20',
    ANATOMY: 'bg-silver-dark/5 text-text-secondary border-silver-dark/20',
    [ROLES.ADMIN]: 'bg-gold-medium text-silver-dark border-gold-dark/30 font-bold',
    [ROLES.CLINICIAN]: 'bg-gold-light text-gold-dark border-gold-medium/30',
    [ROLES.AUDITOR]: 'bg-silver-medium text-gold-dark border-silver-dark/30',
    pending: 'bg-silver-light text-text-secondary border-silver-medium',
    processed: 'bg-gold-medium/10 text-gold-dark border-gold-medium/30',
    success: 'bg-gold-medium/20 text-gold-dark border-gold-medium/40',
    error: 'bg-red-500/10 text-red-600 border-red-500/20',
    processing: 'bg-gold-light animate-pulse text-gold-dark border-gold-medium/20',
    outline: 'bg-transparent text-text-primary border-silver-medium',
    default: 'bg-silver-light text-text-secondary border-silver-medium',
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

