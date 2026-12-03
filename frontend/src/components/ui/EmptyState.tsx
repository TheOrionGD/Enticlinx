import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ 
  icon: Icon, 
  title, 
  description, 
  action,
  className 
}) => {
  return (
    <div className={cn(
      "flex flex-col items-center justify-center py-20 text-center",
      className
    )}>
      {Icon && (
        <div className="mb-6 rounded-full bg-white p-4 border border-cool-steel">
          <Icon className="h-8 w-8 text-cool-steel" />
        </div>
      )}
      <h3 className="text-lg font-display font-bold text-text-primary tracking-tight uppercase">
        {title}
      </h3>
      <p className="mt-2 max-w-xs text-[11px] font-medium text-cool-steel uppercase tracking-widest leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-8">{action}</div>}
    </div>
  );
};

