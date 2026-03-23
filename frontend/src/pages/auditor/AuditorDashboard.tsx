import { ShieldAlert, CheckCircle, Clock } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export const AuditorDashboard = () => {
  const { user } = useAuthStore();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Auditor Dashboard</h1>
        <p className="text-warm-gray mt-1 font-medium">Quality assurance and AI validation center</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-base-900 border border-base-800 p-6 flex flex-col items-center justify-center text-center">
          <div className="h-16 w-16 mb-4 rounded-full border border-gold-500/20 bg-gold-500/10 text-gold-500 flex items-center justify-center">
            <Clock className="h-8 w-8" />
          </div>
          <h3 className="text-4xl font-display font-bold text-ivory">42</h3>
          <p className="text-sm font-bold tracking-widest text-base-500 uppercase mt-2">Notes in Queue</p>
        </div>

        <div className="bg-base-900 border border-base-800 p-6 flex flex-col items-center justify-center text-center">
          <div className="h-16 w-16 mb-4 rounded-full border border-clinical-rose/20 bg-clinical-rose/10 text-clinical-rose flex items-center justify-center">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h3 className="text-4xl font-display font-bold text-ivory">7</h3>
          <p className="text-sm font-bold tracking-widest text-base-500 uppercase mt-2">Flagged Cases</p>
        </div>

        <div className="bg-base-900 border border-base-800 p-6 flex flex-col items-center justify-center text-center">
          <div className="h-16 w-16 mb-4 rounded-full border border-clinical-teal/20 bg-clinical-teal/10 text-clinical-teal flex items-center justify-center">
            <CheckCircle className="h-8 w-8" />
          </div>
          <h3 className="text-4xl font-display font-bold text-ivory">1,402</h3>
          <p className="text-sm font-bold tracking-widest text-base-500 uppercase mt-2">Validated This Month</p>
        </div>
      </div>

      <div className="bg-base-900 border border-base-800 p-6">
        <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase pb-4 border-b border-base-800 mb-6">Recent Activity</h2>
        <div className="space-y-4">
          {[
            { action: 'Approved Note NT-9932', time: '10 mins ago' },
            { action: 'Flagged Entity in Note NT-8841', time: '45 mins ago' },
            { action: 'Corrected ICD Code on Note NT-8810', time: '2 hours ago' },
            { action: 'Approved Note NT-7740', time: '3 hours ago' },
          ].map((activity, i) => (
            <div key={i} className="flex justify-between items-center py-2 border-b border-base-800/50 hover:bg-base-950/20 px-2 transition-colors">
              <div className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-clinical-teal animate-pulse"></span>
                <span className="text-sm text-ivory">{activity.action}</span>
              </div>
              <span className="text-xs font-mono text-base-500">{activity.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
