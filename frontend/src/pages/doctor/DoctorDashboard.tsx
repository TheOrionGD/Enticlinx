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

  // Active cases for a doctor are those processed by AI but not yet audited by doctor
  const activeCases = notes.filter(n => n.status === 'AI_PROCESSED' || n.status === 'DOCTOR_REVIEW');
  const recentActivity = notes.slice(0, 5);

  return (
    <div className="min-h-screen bg-slate-50 p-6 lg:p-10 font-sans">
      <div className="max-w-7xl mx-auto">
        <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Doctor Workspace</h1>
            <p className="text-lg text-slate-600 mt-2 italic font-medium">Medical validation and clinical reasoning portal</p>
          </div>
          <div className="flex items-center space-x-3">
            <button 
              onClick={fetchData}
              className="p-3 bg-white border border-slate-200 rounded-2xl text-slate-500 hover:text-indigo-600 hover:border-indigo-200 transition-all shadow-sm"
            >
              <RefreshCw className={`w-6 h-6 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
            </button>
            <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3 shadow-sm">
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest block">Role</span>
              <span className="text-indigo-700 font-bold">Clinical Specialist</span>
            </div>
          </div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
          {[
            { label: 'Active Queue', value: activeCases.length, icon: ClipboardList, color: 'bg-amber-50 text-amber-600' },
            { label: 'Validated Today', value: stats?.notes_today || 0, icon: BadgeCheck, color: 'bg-emerald-50 text-emerald-600' },
            { label: 'Chat Contexts', value: 14, icon: MessageSquare, color: 'bg-blue-50 text-blue-600' },
            { label: 'Total Patients', value: stats?.patients_handled || 0, icon: Users, color: 'bg-indigo-50 text-indigo-600' },
          ].map((stat, i) => (
            <div key={i} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 flex items-center space-x-4">
              <div className={`p-4 rounded-2xl ${stat.color}`}>
                <stat.icon className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">{stat.label}</p>
                <p className="text-3xl font-black text-slate-900">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Active Cases Table */}
          <div className="lg:col-span-2">
            <section className="bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden h-full">
              <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h2 className="text-2xl font-bold text-slate-900 flex items-center">
                  <Search className="w-7 h-7 mr-3 text-slate-400" />
                  Active Cases Awaiting Validation
                </h2>
                <Link to="/doctor/review-queue" className="text-sm font-bold text-indigo-600 uppercase tracking-widest hover:text-indigo-700">View All</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-black tracking-widest">
                    <tr>
                      <th className="px-8 py-4">Patient / Case</th>
                      <th className="px-8 py-4">Status</th>
                      <th className="px-8 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeCases.length > 0 ? (
                      activeCases.map((caseItem) => (
                        <tr key={caseItem.id} className="hover:bg-slate-50/80 transition-colors group">
                          <td className="px-8 py-6">
                            <div className="flex items-center space-x-4">
                              <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 font-bold text-lg">
                                {caseItem.patient_name?.charAt(0) || 'P'}
                              </div>
                              <div>
                                <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{caseItem.patient_name || 'Anonymous'}</p>
                                <p className="text-xs text-slate-400 font-mono mt-1 uppercase">ID: {caseItem.id.substring(0, 8)} • {caseItem.title}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-8 py-6">
                            <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                              caseItem.status === 'AI_PROCESSED' ? 'bg-indigo-100 text-indigo-700' : 
                              caseItem.status === 'DOCTOR_REVIEW' ? 'bg-amber-100 text-amber-700' : 
                              'bg-slate-100 text-slate-700'
                            }`}>
                              {caseItem.status}
                            </span>
                          </td>
                          <td className="px-8 py-6 text-right">
                            <button 
                              onClick={() => navigate(`/doctor/review/${caseItem.id}`)}
                              className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-sm active:scale-95"
                            >
                              Review & Validate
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

          {/* Quick Actions & AI Chat Panel */}
          <div className="space-y-8">
            <section className="bg-gradient-to-br from-indigo-600 to-blue-700 p-8 rounded-3xl shadow-xl text-white">
              <h3 className="text-2xl font-bold mb-6 flex items-center">
                <MessageSquare className="w-7 h-7 mr-3 text-indigo-200" />
                AI Assistant
              </h3>
              <p className="text-indigo-100 mb-8 leading-relaxed">
                Need help with clinical reasoning or ICD-11 coding guidelines? Ask the EntityEase Assistant.
              </p>
              <button 
                onClick={() => navigate('/chat')}
                className="w-full py-4 bg-white text-indigo-700 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-50 transition-all shadow-lg transform active:scale-95"
              >
                Launch Assistant
              </button>
            </section>

            <section className="bg-white p-8 rounded-3xl shadow-md border border-slate-200">
              <h3 className="text-xl font-bold text-slate-900 mb-6">Recent Activity</h3>
              <div className="space-y-6">
                {recentActivity.map((activity, i) => (
                  <div key={i} className="flex items-start space-x-4">
                    <div className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${activity.status === 'AUDIT' ? 'bg-green-500' : 'bg-slate-300'}`} />
                    <div>
                      <p className="text-sm font-bold text-slate-800">{activity.title}</p>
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
