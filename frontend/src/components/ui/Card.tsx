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
        'bg-white rounded-2xl shadow-sm border p-4 md:p-6 hover:shadow-md transition-all',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardSkeleton = ({ className }: { className?: string }) => (
  <div className={cn('bg-white rounded-2xl shadow-sm border p-6 md:p-8 space-y-4', className)}>
    <div className="h-4 w-1/4 bg-slate-200 animate-pulse rounded-lg" />
    <div className="space-y-3">
      <div className="h-3 w-full bg-slate-200 animate-pulse rounded-lg" />
      <div className="h-3 w-5/6 bg-slate-200 animate-pulse rounded-lg" />
    </div>
  </div>
);

