import { Users, Activity, ShieldCheck, Database } from 'lucide-react';

export const AdminDashboard = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Admin Dashboard</h1>
        <p className="text-warm-gray mt-1 font-medium">System status and overview</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-gold-500/10 border border-gold-500/20 text-gold-500">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Total Users</p>
              <h3 className="text-2xl font-display font-bold text-ivory">1,248</h3>
            </div>
          </div>
        </div>
        
        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-clinical-teal/10 border border-clinical-teal/20 text-clinical-teal">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Active Sessions</p>
              <h3 className="text-2xl font-display font-bold text-ivory">342</h3>
            </div>
          </div>
        </div>

        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-clinical-rose/10 border border-clinical-rose/20 text-clinical-rose">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">System Health</p>
              <h3 className="text-2xl font-display font-bold text-ivory">99.9%</h3>
            </div>
          </div>
        </div>

        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-clinical-amber/10 border border-clinical-amber/20 text-clinical-amber">
              <Database className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Avg Latency</p>
              <h3 className="text-2xl font-display font-bold text-ivory">42ms</h3>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
