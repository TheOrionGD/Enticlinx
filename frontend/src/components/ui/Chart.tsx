import React from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';

interface ChartProps {
  data: Array<{ date: string; count: number }>;
  title: string;
  color?: string;
  type?: 'line' | 'bar' | 'area';
  yLabel?: string;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-cool-steel px-4 py-3 shadow-xl">
        <p className="text-[9px] font-bold tracking-[0.2em] text-cool-steel uppercase mb-1">{label}</p>
        <p className="text-lg font-bold text-text-primary">{payload[0]?.value}</p>
      </div>
    );
  }
  return null;
};

export const Chart = ({ data, title, color = '#5c6b73', type = 'area', yLabel = 'Count' }: ChartProps) => {
  const formattedData = data.map(d => ({
    ...d,
    label: d.date ? d.date.slice(5) : '', // MM-DD
  }));

  return (
    <div className="bg-white border border-cool-steel rounded-panel p-6 h-72 shadow-sm border-t-2 border-t-blue-slate/30">
      <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-jet-black mb-4">{title}</h3>
      {formattedData.length === 0 ? (
        <div className="flex h-48 items-center justify-center">
          <p className="text-[10px] font-bold text-cool-steel uppercase tracking-widest">No data available</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="80%" minWidth={0} minHeight={0}>
          {type === 'bar' ? (
            <BarChart data={formattedData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="#5c6b73" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#5c6b73', fontWeight: 700, letterSpacing: '0.1em' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: '#5c6b73', fontWeight: 700 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(92,107,115,0.05)' }} />
              <Bar dataKey="count" fill={color} radius={[1, 1, 0, 0]} maxBarSize={20} />
            </BarChart>
          ) : type === 'area' ? (
            <AreaChart data={formattedData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id={`grad-${title.replace(/\s/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 2" stroke="#9db4c0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#5c6b73', fontWeight: 700 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: '#5c6b73', fontWeight: 700 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke={color} strokeWidth={1.5} fill={`url(#grad-${title.replace(/\s/g, '')})`} dot={false} />
            </AreaChart>
          ) : (
            <LineChart data={formattedData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="#9db4c0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#5c6b73', fontWeight: 700 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: '#5c6b73', fontWeight: 700 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="count" stroke={color} strokeWidth={1.5} dot={false} />
            </LineChart>
          )}
        </ResponsiveContainer>
      )}
    </div>
  );
};

