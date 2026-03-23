import React from 'react';


interface ChartProps {
  data: Array<{ date: string; count: number }>;
  title: string;
  color?: string;
  yLabel?: string;
}

export const Chart = ({ data, title, color = '#10b981', yLabel = 'Count', ...props }: ChartProps) => {
  return (
    <div className="bg-base-900 border border-base-800 rounded-lg p-6 h-80">
      <h3 className="text-sm font-bold uppercase tracking-wide text-base-400 mb-6">{title}</h3>
      <div className="h-64">
        {/* Recharts LineChart stub - replace with actual after deps */}
        <div className="flex flex-col h-full justify-between">
          <div className="flex items-center justify-between text-[11px] font-bold text-base-600 mb-4">
            <span>Days</span>
            <span>{yLabel}</span>
          </div>
          <div className="flex-1 space-y-px">
            {data.map((d, i) => (
              <div key={i} className="flex items-end h-8 gap-px">
                <div className="flex-1 bg-base-800 rounded" style={{ height: `${(d.count / Math.max(...data.map(dd => dd.count))) * 100}%` }} />
                <span className="w-12 text-right text-[11px] text-base-500 font-mono min-w-[3rem]">{d.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

