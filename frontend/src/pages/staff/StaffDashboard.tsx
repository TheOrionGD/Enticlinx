import { useEffect, useState, useCallback } from 'react';
import { ShieldAlert, CheckCircle, Clock, RefreshCw } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { dashboardApi, RoleDashboardStats } from '../../api/dashboardApi';
import { auditApi } from '../../api/auditApi';
import { useConstantsStore } from '../../store/constantsStore';
import { Spinner } from '../../components/ui/Spinner';

export const AuditorDashboard = () => {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<RoleDashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { roles } = useConstantsStore();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dashboardStats, reviews] = await Promise.all([
        dashboardApi.getStats(roles.AUDITOR || 'auditor'),
        auditApi.getMyReviews()
      ]);
      setStats(dashboardStats);
      setRecentActivity(reviews.slice(0, 5));
    } catch (error) {
      console.error('Failed to fetch auditor dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (isLoading && !stats) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">Auditor Dashboard</h1>
          <p className="text-text-secondary mt-1 font-medium">Quality assurance and AI validation center</p>
        </div>
        <button 
          onClick={fetchData}
          className="p-2 text-base-500 hover:text-text-primary transition-colors"
          title="Refresh Dashboard"
        >
          <RefreshCw className={isLoading ? "h-5 w-5 animate-spin" : "h-5 w-5"} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-cool-steel p-8 flex flex-col items-center justify-center text-center shadow-sm border-t-2 border-t-blue-slate/30 transition-all hover:shadow-md">
          <div className="h-16 w-16 mb-4 rounded-full border border-blue-slate/20 bg-light-blue text-jet-black flex items-center justify-center shadow-inner">
            <Clock className="h-8 w-8" />
          </div>
          <h3 className="text-4xl font-display font-bold text-text-primary">{stats?.pending_reviews || 0}</h3>
          <p className="text-sm font-bold tracking-widest text-text-secondary uppercase mt-2">Notes in Queue</p>
        </div>

        <div className="bg-white border border-cool-steel p-8 flex flex-col items-center justify-center text-center shadow-sm border-t-2 border-t-blue-slate/30 transition-all hover:shadow-md">
          <div className="h-16 w-16 mb-4 rounded-full border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shadow-inner">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h3 className="text-4xl font-display font-bold text-text-primary">{stats?.rejected || 0}</h3>
          <p className="text-sm font-bold tracking-widest text-text-secondary uppercase mt-2">Flagged Cases</p>
        </div>

        <div className="bg-white border border-cool-steel p-8 flex flex-col items-center justify-center text-center shadow-sm border-t-2 border-t-blue-slate/30 transition-all hover:shadow-md">
          <div className="h-16 w-16 mb-4 rounded-full border border-blue-slate/30 bg-blue-slate text-cool-steel flex items-center justify-center shadow-[0_0_15px_rgba(255,215,0,0.2)]">
            <CheckCircle className="h-8 w-8" />
          </div>
          <h3 className="text-4xl font-display font-bold text-text-primary">{stats?.approved || 0}</h3>
          <p className="text-sm font-bold tracking-widest text-text-secondary uppercase mt-2">Validated Overall</p>
        </div>
      </div>

      <div className="bg-white border border-cool-steel p-6 shadow-sm">
        <h2 className="text-sm font-bold tracking-widest text-jet-black uppercase pb-4 border-b border-cool-steel mb-6">Recent Activity</h2>
        <div className="space-y-4">
          {recentActivity.length > 0 ? (
            recentActivity.map((activity, i) => (
              <div key={i} className="flex justify-between items-center py-2 border-b border-light-cyan hover:bg-light-blue/20 px-4 transition-colors">
                <div className="flex items-center gap-3">
                  <span className={`h-1.5 w-1.5 rounded-full ${activity.action === 'approve' ? 'bg-blue-slate shadow-[0_0_8px_rgba(255,215,0,0.5)]' : 'bg-red-500'}`}></span>
                  <span className="text-sm text-text-primary">
                    {activity.action === 'approve' ? 'Approved' : 'Flagged'} Note {activity.note_id?.slice(0, 8).toUpperCase() || 'N/A'}
                  </span>
                </div>
                <span className="text-xs font-mono text-text-secondary tracking-tighter">
                  {new Date(activity.created_at || Date.now()).toLocaleTimeString()}
                </span>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-sm text-text-secondary italic border border-dashed border-cool-steel rounded-none">
              No recent audit activity found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

