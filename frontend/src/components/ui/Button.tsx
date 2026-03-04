import React from 'react';
import { cn } from '../../lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading, children, disabled, ...props }, ref) => {
    const variants = {
      primary: 'bg-clinical-accent text-ivory hover:bg-clinical-accent/90 clinical-glow',
      secondary: 'bg-base-800 text-clinical-accent hover:bg-base-700 border border-clinical-accent/20',
      outline: 'bg-transparent border border-base-700 text-base-500 hover:text-ivory hover:border-clinical-accent/50',
      ghost: 'bg-transparent text-base-500 hover:text-clinical-accent hover:bg-base-800/50',
      danger: 'bg-clinical-rose/10 text-clinical-rose hover:bg-clinical-rose/20 border border-clinical-rose/20',
    };

    const sizes = {
      sm: 'px-4 py-2 text-[9px] uppercase tracking-[0.15em] font-bold',
      md: 'px-6 py-3 text-[10px] uppercase tracking-[0.2em] font-bold',
      lg: 'px-10 py-4 text-[11px] uppercase tracking-[0.25em] font-bold',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center rounded-element transition-all duration-300 active:scale-[0.98] disabled:opacity-20 disabled:pointer-events-none uppercase',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <div className="mr-3 h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : null}
        {children}
      </button>
    );
  }
);
