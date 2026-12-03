import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { notesApi } from '../../api/notesApi';
import { ClinicalNote } from '../../types/api.types';
import {
  Plus,
  UserCircle,
  FilePlus,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  ChevronRight
} from 'lucide-react';

export const NurseDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [recentNotes, setRecentNotes] = useState<ClinicalNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const response = await notesApi.getNotes();
        setRecentNotes(response.slice(0, 5));
      } catch (error) {
        console.error('Failed to fetch notes', error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotes();
  }, []);

  const getStatusIcon = (status: string) => {
    switch (status.toUpperCase()) {
      case 'AI_PROCESSED': return <CheckCircle className="w-5 h-5 text-slate-900" />;
      case 'DOCTOR_REVIEW': return <Clock className="w-5 h-5 text-amber-600" />;
      case 'ERROR': return <AlertCircle className="w-5 h-5 text-red-600" />;
      default: return <Clock className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-full">
        <header className="mb-10">
          <h1 className="text-3xl md:text-4xl font-display font-bold text-slate-900 tracking-tight">Nurse Dashboard</h1>
          <p className="text-lg text-slate-600 mt-2">Welcome back, {user?.name}. Ready to assist patients?</p>
        </header>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-12">
          <Link to="/nurse/new-note" className="group">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all duration-300 transform hover:-translate-y-1 h-full">
              <div className="w-14 h-14 bg-slate-100 rounded-xl flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                <FilePlus className="w-8 h-8 text-slate-700" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Create Clinical Note</h3>
              <p className="text-slate-500">Submit a new clinical narrative for AI-powered medical extraction.</p>
            </div>
          </Link>

          <Link to="/nurse/my-notes" className="group">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all duration-300 transform hover:-translate-y-1 h-full">
              <div className="w-14 h-14 bg-slate-100 rounded-xl flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                <UserCircle className="w-8 h-8 text-slate-700" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Clinical Worklist</h3>
              <p className="text-slate-500">Track and manage your submitted notes and patient records.</p>
            </div>
          </Link>

          <div className="bg-slate-900 p-8 rounded-2xl shadow-sm text-white">
            <h3 className="text-2xl font-bold mb-6">Pipeline Stats</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-white/10 p-4 rounded-xl">
                <span className="text-slate-300">Total Submissions</span>
                <span className="text-2xl font-bold">30+</span>
              </div>
              <div className="flex justify-between items-center bg-white/10 p-4 rounded-xl">
                <span className="text-slate-300">Pipeline Accuracy</span>
                <span className="text-2xl font-bold">98.4%</span>
              </div>
              <div className="flex justify-between items-center bg-white/10 p-4 rounded-xl">
                <span className="text-slate-300">Avg Processing</span>
                <span className="text-2xl font-bold">1.2s</span>
              </div>
            </div>
          </div>
        </div>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-2xl font-bold text-slate-900">Patient Case Activity</h2>
            <Link to="/nurse/my-notes" className="text-slate-700 font-bold tracking-widest text-sm hover:text-slate-900 transition-colors">View Full Registry</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="p-10 text-center text-slate-400">Loading registry...</div>
            ) : recentNotes.length === 0 ? (
              <div className="p-10 text-center text-slate-400">No active cases found.</div>
            ) : (
              recentNotes.map((note) => (
                <div key={note.id} className="p-6 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center">
                      <FileText className="w-6 h-6 text-slate-400" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">{note.title || 'Untitled Note'}</h4>
                      <p className="text-sm text-slate-500">Case ID: {note.id.substring(0, 8)} • {new Date(note.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`px-3 py-1.5 rounded-lg text-[10px] font-black flex items-center gap-1.5 uppercase ${note.status === 'AI_PROCESSED' ? 'bg-slate-900/10 text-slate-900' :
                      note.status === 'DOCTOR_REVIEW' ? 'bg-amber-100 text-amber-700' :
                        note.status === 'FINALIZED' ? 'bg-emerald-100 text-emerald-700' :
                          'bg-slate-100 text-slate-600'
                      }`}>
                      {getStatusIcon(note.status || 'CREATED')}
                      <span className="ml-1">{note.status || 'CREATED'}</span>
                    </span>
                    <Link to={`/notes/${note.id}`} className="text-slate-400 hover:text-slate-900 transition-colors">
                      <ChevronRight className="w-6 h-6" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
