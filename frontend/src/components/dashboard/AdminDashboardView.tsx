import React, { useState, useEffect } from 'react';
import { dashboardApi } from '../../api/dashboardApi';
import { Chart } from '../ui/Chart';
import { Timeline } from '../ui/Timeline';
import { TimelineItem } from './TimelineItem';
import { Users, FileText, CheckCircle, Clock, Database, Activity, BarChart3, Activity as ActivityIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { Spinner } from '../ui/Spinner';

interface AdminDashboardViewProps {
  stats: any;
}

export const AdminDashboardView = ({ stats }: AdminDashboardViewProps) => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi.getAnalytics('admin', 30).then((data) => {
      setAnalytics(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const adminStatCards = [
    { label: 'Total Users', value: analytics?.total_users || 0, icon: Users, color: 'text-clinical-slate' },
    { label: 'Total Notes', value: stats?.total_notes || 0, icon: FileText, color: 'text-clinical-teal' },
    { label: 'Extractions', value: analytics?.total_extractions || 0, icon: ActivityIcon, color: 'text-clinical-amber' },
  ];

  const mockTimelineItems: TimelineItem[] = [
    { title: 'Clinical Note #123 processed', timestamp: '2min ago', status: "completed" },
    { title: 'Audit review approved', timestamp: '5min ago', status: "approved" },
    { title: 'New extraction pending review', timestamp: '12min ago', status: "pending" },
  ];

  if (loading) {
    return <div className="flex items-center justify-center p-12"><Spinner /></div>;
  }

  return (
    <div className="space-y-8">
      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {adminStatCards.map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-base-900 border border-base-800 p-6 rounded-panel"
          >
            <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2">{card.label}</p>
            <p className="text-3xl font-display font-bold text-ivory">{card.value}</p>
            <div className={`p-2 bg-base-950 rounded-full mt-3 w-fit ${card.color}`}>
              <card.icon className="h-5 w-5" />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Analytics Charts */}
      {analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <Chart data={analytics.notes_per_day || []} title="Daily Notes" color="#10b981" />
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <Chart data={analytics.api_usage || []} title="API Usage" color="#f59e0b" />
          </motion.div>
        </div>
      )}

      {/* Activity Timeline */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <Timeline items={mockTimelineItems} title="Recent Platform Activity" />
      </motion.div>
    </div>
  );
};
