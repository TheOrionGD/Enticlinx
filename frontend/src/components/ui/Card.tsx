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
        'bg-white border border-cool-steel rounded-panel shadow-jet-black/5 border-t-2 border-t-blue-slate/30',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardSkeleton = ({ className }: { className?: string }) => (
  <div className={cn('bg-white border border-cool-steel rounded-panel p-8 space-y-4', className)}>
    <div className="h-4 w-1/4 bg-cool-steel/10 animate-pulse rounded-none" />
    <div className="space-y-2">
      <div className="h-3 w-full bg-cool-steel/10 animate-pulse rounded-none" />
      <div className="h-3 w-5/6 bg-cool-steel/10 animate-pulse rounded-none" />
    </div>
  </div>
);

