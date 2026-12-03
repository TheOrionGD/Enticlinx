import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useNoteStore } from '../../store/noteStore';
import { dashboardApi } from '../../api/dashboardApi';
import { 
  ClipboardList, 
  MessageSquare, 
  BadgeCheck,
  Search,
  Users,
  RefreshCw
} from 'lucide-react';

export const DoctorDashboard: React.FC = () => {
  console.log('DoctorDashboard: Rendering clinical workspace...');
  const { user } = useAuthStore();
  const { notes, fetchNotes, isLoading } = useNoteStore();
  const [stats, setStats] = useState<any>(null);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      await fetchNotes();
      const s = await dashboardApi.getStats('doctor');
      setStats(s);
    } catch (error) {
      console.error('Failed to fetch doctor dashboard data:', error);
    }
  }, [fetchNotes]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activeCases = notes.filter(n => n.status === 'AI_PROCESSED' || n.status === 'DOCTOR_REVIEW');
  const recentActivity = notes.slice(0, 5);

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-full">
        <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-slate-900 tracking-tight">Doctor Workspace</h1>
            <p className="text-lg text-slate-600 mt-2 italic font-medium">Medical validation and clinical reasoning portal</p>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={fetchData}
              className="p-3 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900 hover:border-slate-300 transition-all shadow-sm"
            >
              <RefreshCw className={`h-6 w-6 ${isLoading ? 'animate-spin text-slate-900' : ''}`} />
            </button>
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 shadow-sm">
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest block">Role</span>
              <span className="text-slate-900 font-bold">Clinical Specialist</span>
            </div>
          </div>
        </header>

        <div className="grid gap-4 md:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-12">
          {[  
            { label: 'Active Queue', value: activeCases.length, icon: ClipboardList, color: 'bg-amber-100 text-amber-700' },
            { label: 'Validated Today', value: stats?.notes_today || 0, icon: BadgeCheck, color: 'bg-emerald-100 text-emerald-700' },
            { label: 'Chat Contexts', value: 14, icon: MessageSquare, color: 'bg-blue-100 text-blue-700' },
            { label: 'Total Patients', value: stats?.patients_handled || 0, icon: Users, color: 'bg-slate-100 text-slate-700' },
          ].map((stat, i) => (
            <div key={i} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex items-center gap-4">
              <div className={`p-4 rounded-xl ${stat.color}`}>
                <stat.icon className="h-7 w-7" />
              </div>
              <div>
                <p className="text-[10px] font-black tracking-[0.2em] text-slate-500 uppercase">{stat.label}</p>
                <p className="text-2xl md:text-3xl font-display font-black text-slate-900 tracking-tight">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <section className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden h-full">
              <div className="p-6 md:p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-3">
                  <Search className="h-6 w-6 text-slate-400" />
                  Active Cases Awaiting Validation
                </h2>
                <Link to="/doctor/review-queue" className="text-sm font-bold text-slate-700 hover:text-slate-900 uppercase tracking-widest">View All</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Patient / Case</th>
                      <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Status</th>
                      <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeCases.length > 0 ? (
                      activeCases.map((caseItem) => (
                        <tr key={caseItem.id} className="hover:bg-slate-50 transition-colors group">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-4">
                              <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center font-bold text-slate-600">
                                {caseItem.patient_name?.charAt(0) || 'P'}
                              </div>
                              <div>
                                <p className="font-bold text-slate-900 group-hover:text-slate-700 transition-colors">{caseItem.patient_name || 'Anonymous'}</p>
                                <p className="text-xs text-slate-400 mt-1 font-mono uppercase">ID: {caseItem.id.substring(0, 8)}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                              caseItem.status === 'AI_PROCESSED' ? 'bg-slate-900/10 text-slate-900' : 
                              caseItem.status === 'DOCTOR_REVIEW' ? 'bg-amber-100 text-amber-700' : 
                              'bg-slate-100 text-slate-600'
                            }`}>
                              {caseItem.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button 
                              onClick={() => navigate(`/doctor/review/${caseItem.id}`)}
                              className="px-5 py-2 bg-slate-900 text-slate-50 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all"
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="px-8 py-20 text-center text-slate-400 italic">
                          No active cases awaiting validation. Great work!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="bg-slate-900 p-8 rounded-2xl shadow-sm text-white">
              <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                <MessageSquare className="h-6 w-6 text-slate-400" />
                AI Assistant
              </h3>
              <p className="text-slate-400 mb-8 leading-relaxed text-sm">
                Need help with clinical reasoning or ICD-11 coding guidelines? Ask the Enticlinx Assistant.
              </p>
              <button 
                onClick={() => navigate('/chat')}
                className="w-full py-4 bg-white text-slate-900 rounded-xl font-bold uppercase tracking-widest hover:bg-slate-100 transition-all shadow-lg"
              >
                Launch Assistant
              </button>
            </section>

            <section className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold text-slate-900 mb-6">Recent Activity</h3>
              <div className="space-y-6">
                {recentActivity.map((activity, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${
                      activity.status === 'FINALIZED' ? 'bg-emerald-500' : 
                      activity.status === 'AUDIT' ? 'bg-blue-500' : 
                      'bg-slate-300'
                    }`} />
                    <div>
                      <p className="text-sm font-bold text-slate-800 line-clamp-1">{activity.title}</p>
                      <p className="text-xs text-slate-400 mt-1">{new Date(activity.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

