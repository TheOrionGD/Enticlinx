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
    [roles.ADMIN || 'admin']: 'bg-gold-medium text-silver-dark border-gold-dark/30 font-bold',
    [roles.CLINICIAN || 'doctor']: 'bg-gold-light text-gold-dark border-gold-medium/30',
    [roles.AUDITOR || 'auditor']: 'bg-silver-medium text-gold-dark border-silver-dark/30',
    pending: 'bg-silver-light text-text-secondary border-silver-medium',
    processed: 'bg-gold-medium/10 text-gold-dark border-gold-medium/30',
    success: 'bg-gold-medium/20 text-gold-dark border-gold-medium/40',
    error: 'bg-red-500/10 text-red-600 border-red-500/20',
    processing: 'bg-gold-light animate-pulse text-gold-dark border-gold-medium/20',
    outline: 'bg-transparent text-text-primary border-silver-medium',
    default: 'bg-silver-light text-text-secondary border-silver-medium',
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

