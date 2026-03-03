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
        'bg-base-900 border border-base-800 rounded-panel shadow-[0_4px_20px_rgba(0,0,0,0.3)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
