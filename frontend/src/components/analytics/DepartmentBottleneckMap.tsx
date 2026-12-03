import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { dashboardApi, Department } from '../../api/dashboardApi';

interface ChartData {
  time: string;
  [key: string]: string | number; // now 'time' is allowed
}

export const DepartmentBottleneckMap = () => {
  const [data, setData] = useState<ChartData[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [deptsRes, constRes] = await Promise.all([
          dashboardApi.getDepartments(),
          dashboardApi.getConstant('entity_colors') // fallback colors if needed
        ]);
        
        setDepartments(deptsRes);
        
        const analyticsData = await dashboardApi.getAnalytics('bottleneck', 24); // 24-hour window for intraday bottlenecks
        // Defensive property access with optional chaining and fallback to empty array
        const bottleneckData = analyticsData?.bottlenecks ?? analyticsData?.data ?? [];
        setData(Array.isArray(bottleneckData) ? bottleneckData : []);
      } catch (err) {
        setError('Failed to load department data');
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
        <div className="text-base-500 animate-pulse">Loading live data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-cool-steel p-6 h-[400px] flex items-center justify-center">
        <div className="text-red-600 text-sm">{error}</div>
      </div>
    );
  }

  // Dynamic gradients from departments
  const gradientDefs = departments.slice(0, 3).map(dept => (
    <linearGradient key={dept.code} id={`color${dept.code}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="5%" stopColor={dept.color} stopOpacity={0.3}/>
      <stop offset="95%" stopColor={dept.color} stopOpacity={0}/>
    </linearGradient>
  ));

  return (
    <div className="bg-white border border-cool-steel p-6 h-[400px]">
      <div className="mb-6 flex justify-between items-start">
         <div>
            <h3 className="text-sm font-bold tracking-widest text-text-primary uppercase">Validation Queue Density</h3>
            <p className="text-[10px] text-base-500 font-bold uppercase tracking-widest mt-1">
              Live from Backend - {departments.length} Departments
            </p>
         </div>
         <span className="text-[10px] font-bold tracking-widest text-red-600 uppercase border border-red-600/30 bg-red-600/10 px-2 py-1 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse"></span>
            Live Backend Data
         </span>
      </div>
      
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <defs>
              {gradientDefs}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
            <XAxis dataKey="time" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#111', borderColor: '#333', fontSize: '12px' }}
              itemStyle={{ color: '#fff' }}
              labelStyle={{ color: '#fff' }}
            />
            {departments.slice(0, 3).map(dept => (
              <Area 
                key={dept.code}
                type="monotone" 
                dataKey={dept.code} 
                stroke={dept.color} 
                fillOpacity={1} 
                fill={`url(#color${dept.code})`}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

