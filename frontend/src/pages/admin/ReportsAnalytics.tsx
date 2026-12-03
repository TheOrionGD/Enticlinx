import { useEffect, useState } from 'react';
import { BarChart3, TrendingUp, Users } from 'lucide-react';
import { ExtractedEntitiesChart } from '../../components/analytics/ExtractedEntitiesChart';
import { dashboardApi } from '../../api/dashboardApi';
import { useConstantsStore } from '../../store/constantsStore';
import { Spinner } from '../../components/ui/Spinner';
import { AdminAnalytics } from '../../types';

export const ReportsAnalytics = () => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { roles } = useConstantsStore();

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const data = await dashboardApi.getAnalytics(roles.ADMIN || 'admin');
        setAnalytics(data);
      } catch (err) {
        console.error('Failed to fetch analytics:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-40">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">Reports & Analytics</h1>
        <p className="text-text-secondary mt-1 font-medium">Platform usage and performance metrics</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ExtractedEntitiesChart />

        <div className="bg-white border border-cool-steel p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase">Top Active Clinicians</h2>
            <Users className="h-5 w-5 text-jet-black" />
          </div>
          <div className="space-y-4">
            {analytics?.top_clinicians?.map((user: any, i: number) => (
              <div key={i} className="flex justify-between items-center p-3 border border-cool-steel bg-light-cyan/50">
                <span className="text-sm font-bold text-text-primary">{user.name}</span>
                <span className="text-sm font-bold tracking-widest text-jet-black">{user.count} <span className="text-xs text-base-600">Notes</span></span>
              </div>
            )) || (
              <p className="text-base-600 text-xs italic text-center py-10">No clinician activity tracked yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

