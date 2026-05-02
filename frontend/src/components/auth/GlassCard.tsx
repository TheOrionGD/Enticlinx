import React from 'react';
import { cn } from '../../lib/utils';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'default' | 'dark' | 'accent';
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  padding = 'lg',
  variant = 'default',
}) => {
  const paddingMap = {
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
    xl: 'p-10',
  };

  const variantMap = {
    default:
      'bg-white/10 border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.12)]',
    dark: 'bg-black/20 border-white/5 shadow-[0_8px_32px_rgba(0,0,0,0.24)]',
    accent:
      'bg-violet-500/10 border-violet-400/20 shadow-[0_8px_32px_rgba(167,139,250,0.15)]',
  };

  return (
    <div
      className={cn(
        'relative rounded-3xl backdrop-blur-xl',
        paddingMap[padding],
        variantMap[variant],
        className
      )}
    >
      {/* Subtle top highlight */}
      <div className="absolute top-0 left-6 right-6 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
      {children}
    </div>
  );
};

