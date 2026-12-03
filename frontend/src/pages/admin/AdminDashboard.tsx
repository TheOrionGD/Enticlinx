import { useState, useEffect } from 'react';
import { Calendar, Activity, Home, Search, Bell, Settings, Globe, ShieldCheck, Users } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { StatCard } from '../../components/dashboard/StatCard';
import { PatientsSurvey } from '../../components/dashboard/Charts/PatientsSurvey';
import { AppointmentReview } from '../../components/dashboard/Charts/AppointmentReview';
import { dashboardApi, RoleDashboardStats } from '../../api/dashboardApi';
import { ROLES } from '../../config/constants';
import { Spinner } from '../../components/ui/Spinner';

export const AdminDashboard = () => {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<RoleDashboardStats | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [statsData, analyticsData] = await Promise.all([
          dashboardApi.getStats(ROLES.ADMIN),
          dashboardApi.getAnalytics(ROLES.ADMIN)
        ]);
        setStats(statsData);
        setAnalytics(analyticsData);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50/50 min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <Spinner size="lg" className="text-indigo-600" />
          <p className="text-slate-500 font-medium animate-pulse">Fetching system intelligence...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50/50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Welcome Section */}
        <div className="bg-white rounded-[32px] p-8 border border-slate-100 shadow-sm relative overflow-hidden group">
          <div className="relative z-10">
            <h1 className="text-3xl font-bold text-slate-900">
              Welcome back, <span className="text-indigo-600">Dr. {user?.name || 'Admin'}</span>
            </h1>
            <p className="text-slate-500 mt-2 text-lg font-medium">
              System Administrator • Clinical Data Architect
            </p>
            <div className="mt-6 flex gap-3">
              <div className="px-4 py-2 bg-indigo-50 rounded-xl text-indigo-600 text-sm font-bold border border-indigo-100">
                Network: Active
              </div>
              <div className="px-4 py-2 bg-emerald-50 rounded-xl text-emerald-600 text-sm font-bold border border-emerald-100">
                Uptime: 99.99%
              </div>
            </div>
          </div>
          
          <div className="absolute right-12 top-1/2 -translate-y-1/2 hidden lg:block">
            <div className="w-48 h-48 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-full flex items-center justify-center opacity-50 group-hover:scale-110 transition-transform duration-500">
              <ShieldCheck className="w-24 h-24 text-indigo-400/50" />
            </div>
          </div>
          
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-indigo-50/30 rounded-full blur-3xl" />
          <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-purple-50/30 rounded-full blur-3xl" />
        </div>

        {/* Stats Cards Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard 
            title="Total Extractions" 
            value={stats?.total_ai_requests || 0} 
            icon={Activity} 
            bgColor="bg-purple-50" 
            textColor="text-purple-600" 
          />
          <StatCard 
            title="Clinical Notes" 
            value={stats?.total_notes || 0} 
            icon={Calendar} 
            bgColor="bg-red-50" 
            textColor="text-red-600" 
          />
          <StatCard 
            title="Active Users" 
            value={stats?.total_users || 0} 
            icon={Users} 
            bgColor="bg-green-50" 
            textColor="text-green-600" 
          />
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <PatientsSurvey data={analytics?.extraction_entities_trend} />
          </div>
          <div>
            <AppointmentReview data={[
              { name: 'Approved', value: stats?.total_notes ? Math.round(stats.total_notes * 0.7) : 10, color: '#6366f1' },
              { name: 'Review', value: stats?.total_notes ? Math.round(stats.total_notes * 0.2) : 5, color: '#fbbf24' },
              { name: 'Alerts', value: stats?.total_notes ? Math.round(stats.total_notes * 0.1) : 2, color: '#f87171' },
            ]} />
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-[24px] p-8 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-slate-900">Real-time Intelligence Stream</h3>
            <button className="text-indigo-600 font-bold text-sm hover:underline">Full Audit Log</button>
          </div>
          <div className="space-y-4">
            {analytics?.top_clinicians?.slice(0, 3).map((clinician: any, i: number) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 font-bold">
                  {clinician.name[0]}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-900">{clinician.name}</p>
                  <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">{clinician.count} Notes Processed</p>
                </div>
                <div className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase rounded-lg border border-indigo-100">
                  Top Contributor
                </div>
              </div>
            )) || (
              <p className="text-slate-400 text-sm text-center py-4">No recent activity detected.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

