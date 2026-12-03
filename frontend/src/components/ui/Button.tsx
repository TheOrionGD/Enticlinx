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
      primary: 'bg-blue-slate text-light-cyan hover:bg-jet-black hover:text-white shadow-jet-black/10',
      secondary: 'bg-cool-steel text-jet-black hover:bg-blue-slate hover:text-white border border-jet-black/10',
      outline: 'bg-transparent border border-cool-steel text-text-secondary hover:text-jet-black hover:border-blue-slate',
      ghost: 'bg-transparent text-text-secondary hover:text-jet-black hover:bg-cool-steel/10',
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

