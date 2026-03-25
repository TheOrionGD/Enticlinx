import React from 'react';
import { cn } from '../../lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  className?: string;
}

export const Card = ({ className, children, ...props }: CardProps) => {
  return (
    <div
      className={cn(
        'bg-silver-light border border-silver-medium rounded-panel shadow-[0_2px_12px_rgba(0,0,0,0.05)] border-t-2 border-t-gold-medium/30',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

