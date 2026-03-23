import { BarChart3, TrendingUp, Users } from 'lucide-react';
import { ExtractedEntitiesChart } from '../../components/analytics/ExtractedEntitiesChart';

export const ReportsAnalytics = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Reports & Analytics</h1>
        <p className="text-warm-gray mt-1 font-medium">Platform usage and performance metrics</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ExtractedEntitiesChart />

        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase">Top Active Clinicians</h2>
            <Users className="h-5 w-5 text-clinical-teal" />
          </div>
          <div className="space-y-4">
            {[
              { name: 'Dr. Sarah Connor', count: 428 },
              { name: 'Dr. John Watson', count: 382 },
              { name: 'Dr. Gregory House', count: 310 },
              { name: 'Dr. Stephen Strange', count: 289 },
            ].map((user, i) => (
              <div key={i} className="flex justify-between items-center p-3 border border-base-800 bg-base-950/50">
                <span className="text-sm font-bold text-ivory">{user.name}</span>
                <span className="text-sm font-bold tracking-widest text-clinical-teal">{user.count} <span className="text-xs text-base-600">Notes</span></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
