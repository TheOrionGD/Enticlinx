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
      primary: 'bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-silver-light shadow-[0_2px_10px_rgba(184,134,11,0.2)]',
      secondary: 'bg-silver-medium text-gold-dark hover:bg-silver-dark hover:text-gold-light border border-gold-dark/20',
      outline: 'bg-transparent border border-silver-dark text-text-secondary hover:text-gold-dark hover:border-gold-medium',
      ghost: 'bg-transparent text-text-secondary hover:text-gold-dark hover:bg-silver-medium/20',
      danger: 'bg-red-500/10 text-red-600 hover:bg-red-500/20 border border-red-500/20',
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

