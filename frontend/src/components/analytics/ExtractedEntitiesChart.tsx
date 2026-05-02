import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const data = [
  { name: 'Mon', problems: 400, medications: 240, anatomy: 240 },
  { name: 'Tue', problems: 300, medications: 139, anatomy: 221 },
  { name: 'Wed', problems: 200, medications: 980, anatomy: 229 },
  { name: 'Thu', problems: 278, medications: 390, anatomy: 200 },
  { name: 'Fri', problems: 189, medications: 480, anatomy: 218 },
  { name: 'Sat', problems: 239, medications: 380, anatomy: 250 },
  { name: 'Sun', problems: 349, medications: 430, anatomy: 210 },
];

export const ExtractedEntitiesChart = () => {
  return (
    <div className="bg-white border border-silver-medium p-6 h-[400px]">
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

