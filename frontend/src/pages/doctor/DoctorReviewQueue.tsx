import React, { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNoteStore } from '../../store/noteStore';
import { 
  ClipboardList, 
  Search,
  RefreshCw,
  ArrowLeft
} from 'lucide-react';

export const DoctorReviewQueue: React.FC = () => {
  const { notes, fetchNotes, isLoading } = useNoteStore();
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      console.log('DoctorReviewQueue: Fetching clinical queue data...');
      await fetchNotes();
    } catch (error) {
      console.error('Failed to fetch doctor review queue:', error);
    }
  }, [fetchNotes]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activeCases = notes.filter(n => n.status === 'AI_PROCESSED' || n.status === 'DOCTOR_REVIEW');

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-6xl mx-auto">
        <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => navigate('/doctor/dashboard')}
              className="p-2 hover:bg-white rounded-xl transition-all text-slate-400 hover:text-slate-900"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
            <div>
              <h1 className="text-3xl font-display font-bold text-slate-900 tracking-tight">Clinical Review Queue</h1>
              <p className="text-slate-600 mt-1 font-medium">Prioritized cases awaiting medical validation</p>
            </div>
          </div>
          <button 
            onClick={fetchData}
            className="p-3 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900 transition-all shadow-sm flex items-center gap-2 font-bold text-xs uppercase tracking-widest"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin text-slate-900' : ''}`} />
            Refresh Queue
          </button>
        </header>

        <section className="bg-white rounded-[2rem] shadow-xl border border-slate-200 overflow-hidden">
          <div className="p-8 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-3">
              <ClipboardList className="h-6 w-6 text-indigo-500" />
              Active Cases ({activeCases.length})
            </h2>
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search patients..." 
                className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Case Information</th>
                  <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Priority</th>
                  <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Status</th>
                  <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeCases.length > 0 ? (
                  activeCases.map((caseItem) => (
                    <tr key={caseItem.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center font-black text-lg">
                            {caseItem.patient_name?.charAt(0) || 'P'}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{caseItem.patient_name || 'Anonymous'}</p>
                            <p className="text-[10px] text-slate-400 mt-1 font-mono uppercase tracking-widest">Case ID: {caseItem.id.substring(0, 8)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                          caseItem.review_priority === 'HIGH_PRIORITY_REVIEW' ? 'bg-rose-100 text-rose-600' : 
                          caseItem.review_priority === 'LOW_PRIORITY_REVIEW' ? 'bg-emerald-100 text-emerald-600' : 
                          'bg-slate-100 text-slate-500'
                        }`}>
                          {caseItem.review_priority?.replace('_REVIEW', '').replace('_', ' ') || 'NORMAL'}
                        </span>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2">
                           <div className={`w-2 h-2 rounded-full ${caseItem.status === 'AI_PROCESSED' ? 'bg-slate-400' : 'bg-amber-400'}`} />
                           <span className="text-xs font-bold text-slate-700">{caseItem.status}</span>
                        </div>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <button 
                          onClick={() => navigate(`/doctor/review/${caseItem.id}`)}
                          className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-md active:scale-95"
                        >
                          Launch Review
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-8 py-32 text-center">
                      <div className="max-w-xs mx-auto">
                        <ClipboardList className="h-16 w-16 text-slate-200 mx-auto mb-4" />
                        <p className="text-slate-400 font-medium italic">Your review queue is currently empty. All cases have been processed.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
