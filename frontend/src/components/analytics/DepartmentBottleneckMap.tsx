import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const data = [
  { time: '08:00', cardiology: 12, general: 5, oncology: 3 },
  { time: '10:00', cardiology: 45, general: 12, oncology: 8 },
  { time: '12:00', cardiology: 68, general: 25, oncology: 15 },
  { time: '14:00', cardiology: 85, general: 30, oncology: 18 },
  { time: '16:00', cardiology: 55, general: 45, oncology: 25 },
  { time: '18:00', cardiology: 25, general: 60, oncology: 12 },
];

export const DepartmentBottleneckMap = () => {
  return (
    <div className="bg-base-900 border border-base-800 p-6 h-[400px]">
      <div className="mb-6 flex justify-between items-start">
         <div>
            <h3 className="text-sm font-bold tracking-widest text-ivory uppercase">Validation Queue Density</h3>
            <p className="text-[10px] text-base-500 font-bold uppercase tracking-widest mt-1">Live Submissions by Specialty</p>
         </div>
         <span className="text-[10px] font-bold tracking-widest text-clinical-rose uppercase border border-clinical-rose/30 bg-clinical-rose/10 px-2 py-1 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-rose animate-pulse"></span>
            Cardiology Bottleneck Peak 14:00
         </span>
      </div>
      
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="colorCardio" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#e55a5a" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#e55a5a" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorGen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4fd1c5" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#4fd1c5" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
            <XAxis dataKey="time" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#111', borderColor: '#333', fontSize: '12px' }}
              itemStyle={{ color: '#fff' }}
            />
            <Area type="monotone" dataKey="general" stroke="#4fd1c5" fillOpacity={1} fill="url(#colorGen)" />
            <Area type="monotone" dataKey="cardiology" stroke="#e55a5a" fillOpacity={1} fill="url(#colorCardio)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
