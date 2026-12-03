import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { dashboardApi } from '../../api/dashboardApi';

export const ExtractedEntitiesChart = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const analyticsData = await dashboardApi.getAnalytics('admin', 7); // 7 days for the chart
        const trendData = analyticsData?.extraction_entities_trend ?? [];
        setData(trendData);
      } catch (err) {
        setError('Failed to load extraction data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-cool-steel p-6 h-[400px] flex items-center justify-center">
        <div className="text-base-500 animate-pulse">Loading extraction data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-cool-steel p-6 h-[400px] flex items-center justify-center">
        <div className="text-red-500">{error}</div>
      </div>
    );
  }
  return (
    <div className="bg-white border border-cool-steel p-6 h-[400px]">
      <div className="mb-6">
        <h3 className="text-sm font-bold tracking-widest text-text-primary uppercase">Extraction Volume by Category</h3>
        <p className="text-[10px] text-base-500 font-bold uppercase tracking-widest mt-1">7-Day Moving Average</p>
      </div>
      
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <BarChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
            <XAxis dataKey="name" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickLine={false} axisLine={false} />
            <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickLine={false} axisLine={false} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#111', borderColor: '#333', fontSize: '12px' }}
              itemStyle={{ color: '#fff' }}
              cursor={{ fill: '#222' }}
            />
            <Legend wrapperStyle={{ fontSize: '10px' }} iconType="circle" />
            <Bar dataKey="problems" name="Problems (ICD)" fill="#e55a5a" stackId="a" />
            <Bar dataKey="medications" name="Medications (RxNorm)" fill="#caab5e" stackId="a" />
            <Bar dataKey="anatomy" name="Anatomy" fill="#4fd1c5" stackId="a" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

