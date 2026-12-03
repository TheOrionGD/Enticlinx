import React from 'react';
import { cn } from '../../lib/utils';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
}

export const Skeleton = ({ className, variant = 'rectangular', ...props }: SkeletonProps) => {
  return (
    <div
      className={cn(
        "animate-pulse bg-cool-steel/10",
        variant === 'text' && "h-4 w-full rounded-none",
        variant === 'circular' && "rounded-full",
        variant === 'rectangular' && "rounded-none",
        className
      )}
      {...props}
    />
  );
};

