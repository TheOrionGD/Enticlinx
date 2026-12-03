import React from 'react';
import { Clock, FileText, CheckCircle, AlertCircle } from 'lucide-react';

interface TimelineItem {
  title: string;
  timestamp: string;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  description?: string;
}

interface TimelineProps {
  items: TimelineItem[];
  title: string;
}

export const Timeline = ({ items, title }: TimelineProps) => {
  return (
    <div className="bg-white border border-cool-steel rounded-lg p-6">
      <h3 className="text-sm font-bold uppercase tracking-wide text-base-400 mb-6 flex items-center gap-2">
        <Clock className="h-4 w-4" />
        {title}
      </h3>
      <div className="relative">
        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-slate/30 to-blue-slate/10" />
        {items.map((item, index) => {
          const Icon = item.status === 'approved' ? CheckCircle : item.status === 'rejected' ? AlertCircle : FileText;
          const color = item.status === 'approved' ? 'text-jet-black' : item.status === 'rejected' ? 'text-red-600' : 'text-clinical-amber';
          return (
            <div key={index} className="flex items-start gap-4 mb-8 relative">
              <div className="flex h-10 w-10 items-center justify-center bg-light-cyan border-2 border-cool-steel rounded-full mt-1 flex-shrink-0">
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-sm text-text-primary line-clamp-1 mb-1">{item.title}</h4>
                {item.description && <p className="text-xs text-text-secondary mb-2 line-clamp-2">{item.description}</p>}
                <span className="text-[11px] font-bold text-base-600 tracking-wide uppercase">{item.timestamp}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};


