import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip,
  Legend
} from 'recharts';
import { appointmentReviewData } from '../../../data/dashboardData';
import { Button } from '../../ui/Button';

interface AppointmentReviewProps {
  data?: any[];
}

export const AppointmentReview = ({ data }: AppointmentReviewProps) => {
  const displayData = data || appointmentReviewData;
  const total = displayData.reduce((acc, curr) => acc + curr.value, 0);

  return (
    <div className="bg-white p-6 rounded-[24px] border border-slate-100 shadow-sm h-[400px] flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-bold text-slate-900">Appointment Review</h3>
      </div>
      <div className="flex-1 relative w-full h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={displayData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
            >
              {displayData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ 
                borderRadius: '12px', 
                border: 'none', 
                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' 
              }}
            />
            <Legend verticalAlign="bottom" height={36}/>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
          <p className="text-2xl font-bold text-slate-900">{total}</p>
          <p className="text-[10px] font-medium text-slate-400 uppercase tracking-widest">Total</p>
        </div>
      </div>
      <div className="mt-4">
        <Button className="w-full rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border-none">
          Modify Availability
        </Button>
      </div>
    </div>
  );
};
