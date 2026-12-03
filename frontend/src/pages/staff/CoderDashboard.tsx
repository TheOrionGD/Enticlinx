import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { auditApi } from '../../api/auditApi';
import { 
  Layers, 
  Search, 
  Scale, 
  RefreshCw,
  CheckCircle,
  Tag
} from 'lucide-react';

export const CoderDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [queue, setQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    try {
      // For coders/auditors, the queue is basically what's in AUDIT status
      const data = await auditApi.getQueue();
      setQueue(data);
    } catch (error) {
      console.error('Failed to fetch coding queue', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const isAuditor = user?.role?.toLowerCase() === 'auditor';

  return (
    <div className="min-h-screen bg-slate-50 p-6 lg:p-10">
      <div className="max-w-7xl mx-auto">
        <header className="mb-10 flex justify-between items-end">
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">
              {isAuditor ? 'Clinical Audit Control' : 'ICD-11 Coding Dashboard'}
            </h1>
            <p className="text-lg text-slate-600 mt-2">
              {isAuditor ? 'Validation and forensic data integrity portal' : 'Semantic search and registry assignment center'}
            </p>
          </div>
          <div className="flex space-x-3">
            <button 
              onClick={fetchQueue}
              className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm text-slate-500 hover:text-indigo-600 transition-all"
            >
              <RefreshCw className={`w-6 h-6 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {/* Coder Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
                <Layers className="w-8 h-8" />
              </div>
              <span className="text-4xl font-black text-slate-900">{queue.length}</span>
            </div>
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">
              {isAuditor ? 'Pending Audit' : 'Awaiting Assignment'}
            </h3>
            <div className="mt-4 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-amber-400 w-1/3" />
            </div>
          </div>

          <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <CheckCircle className="w-8 h-8" />
              </div>
              <span className="text-4xl font-black text-slate-900">42</span>
            </div>
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Completed (Today)</h3>
            <div className="mt-4 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-400 w-2/3" />
            </div>
          </div>

          <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
                <Tag className="w-8 h-8" />
              </div>
              <span className="text-4xl font-black text-slate-900">99.1%</span>
            </div>
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Compliance Rate</h3>
            <div className="mt-4 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-400 w-[99.1%]" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Queue */}
          <div className="lg:col-span-3">
            <section className="bg-white rounded-[2rem] shadow-xl border border-slate-200 overflow-hidden">
              <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <h2 className="text-xl font-black text-slate-900 flex items-center">
                  <Search className="w-7 h-7 mr-3 text-slate-400" />
                  {isAuditor ? 'Audit Control Queue' : 'Coding Worklist'}
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {loading ? (
                  <div className="p-20 text-center text-slate-400 font-bold uppercase tracking-widest">Syncing Registry Queue...</div>
                ) : queue.length === 0 ? (
                  <div className="p-20 text-center text-slate-400 italic">Worklist empty. No cases awaiting {isAuditor ? 'audit' : 'ICD assignment'}.</div>
                ) : (
                  queue.map((item) => (
                    <div key={item.id} className="p-8 hover:bg-slate-50 transition-all flex items-center justify-between group">
                      <div className="flex items-center space-x-6">
                        <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-2xl font-black text-slate-300 group-hover:bg-indigo-50 group-hover:text-indigo-400 transition-colors">
                          #
                        </div>
                        <div>
                          <h4 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{item.note?.title || 'Untitled Case'}</h4>
                          <div className="flex items-center space-x-4 mt-2">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Status: {item.status}</span>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">•</span>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{new Date(item.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-6">
                        <div className="text-right">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">AI Confidence</p>
                          <p className="text-lg font-black text-emerald-600">{Math.round((item.average_confidence || 0) * 100)}%</p>
                        </div>
                        <button 
                          onClick={() => navigate(isAuditor ? `/auditor/audit-queue` : `/coder/queue`)}
                          className="px-8 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-600 hover:shadow-lg transition-all transform active:scale-95"
                        >
                          {isAuditor ? 'Audit Case' : 'Assign Codes'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Sidebar Tools */}
          <div className="space-y-8">
            <section className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200">
              <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center">
                <Scale className="w-6 h-6 mr-2 text-indigo-600" />
                Compliance Tracker
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-bold">Registry Sync</span>
                  <span className="text-emerald-600 font-black">Active</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-bold">FAISS Index</span>
                  <span className="text-emerald-600 font-black">v1.2.4</span>
                </div>
                <hr className="border-slate-100" />
                <div className="text-xs text-slate-400 leading-relaxed font-medium">
                  Ensure all ICD-11 codes meet the WHO-2024 compliance standards before finalizing.
                </div>
              </div>
            </section>

            <Link to="/icd-browser" className="block group">
              <div className="bg-primary-600 p-8 rounded-[2rem] shadow-xl text-white hover:bg-primary-700 transition-all transform hover:-translate-y-1">
                <h3 className="text-xl font-black mb-4">Semantic Search</h3>
                <p className="text-primary-100 text-sm mb-6 leading-relaxed">
                  Search the full ICD-11 registry using natural language and FAISS-powered semantic matching.
                </p>
                <div className="flex justify-end">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Search className="w-8 h-8" />
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
