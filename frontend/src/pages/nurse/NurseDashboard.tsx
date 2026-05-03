import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { notesApi } from '../../api/notesApi';
import { ClinicalNote } from '../../types/api.types';
import { 
  Plus, 
  UserCircle, 
  FilePlus, 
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
      case 'PROCESSING': return <Clock className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'REVIEWED': return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'ERROR': return <AlertCircle className="w-5 h-5 text-red-500" />;
      default: return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 lg:p-10">
      <div className="max-w-7xl mx-auto">
        <header className="mb-10">
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Nurse Dashboard</h1>
          <p className="text-lg text-slate-600 mt-2">Welcome back, {user?.name}. Ready to assist patients?</p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          <Link to="/nurse/upload" className="group">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 hover:border-primary-500 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 h-full">
              <div className="w-14 h-14 bg-primary-50 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <FilePlus className="w-8 h-8 text-primary-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Upload Clinical Note</h3>
              <p className="text-slate-500">Ingest new clinical notes (PDF, Text, JSON) into the AI pipeline.</p>
            </div>
          </Link>

          <Link to="/nurse/patient-info" className="group">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 hover:border-indigo-500 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 h-full">
              <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <UserCircle className="w-8 h-8 text-indigo-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Patient Basic Info</h3>
              <p className="text-slate-500">Enter patient metadata including age, symptoms, and vitals.</p>
            </div>
          </Link>

          <div className="bg-gradient-to-br from-primary-600 to-indigo-700 p-8 rounded-3xl shadow-lg text-white">
            <h3 className="text-2xl font-bold mb-4">Quick Stats</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-white/10 p-3 rounded-xl backdrop-blur-sm">
                <span>Notes Processed Today</span>
                <span className="text-2xl font-bold">12</span>
              </div>
              <div className="flex justify-between items-center bg-white/10 p-3 rounded-xl backdrop-blur-sm">
                <span>Pending Review</span>
                <span className="text-2xl font-bold">4</span>
              </div>
              <div className="flex justify-between items-center bg-white/10 p-3 rounded-xl backdrop-blur-sm">
                <span>Avg. Confidence</span>
                <span className="text-2xl font-bold">94%</span>
              </div>
            </div>
          </div>
        </div>

        <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-8 border-b border-slate-100 flex justify-between items-center">
            <h2 className="text-2xl font-bold text-slate-900">Recent Activity</h2>
            <Link to="/nurse/notes" className="text-primary-600 font-semibold hover:text-primary-700 transition-colors">View All Notes</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="p-10 text-center text-slate-400">Loading activity...</div>
            ) : recentNotes.length === 0 ? (
              <div className="p-10 text-center text-slate-400">No recent notes found.</div>
            ) : (
              recentNotes.map((note) => (
                <div key={note.id} className="p-6 hover:bg-slate-50 transition-colors flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center">
                      <Plus className="w-6 h-6 text-slate-400" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">{note.title || 'Untitled Note'}</h4>
                      <p className="text-sm text-slate-500">Patient: {note.patient_name || 'N/A'} • {new Date(note.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold flex items-center space-x-1 ${
                      note.status === 'PROCESSING' ? 'bg-blue-50 text-blue-700' :
                      note.status === 'REVIEWED' ? 'bg-green-50 text-green-700' :
                      'bg-slate-50 text-slate-700'
                    }`}>
                      {getStatusIcon(note.status || 'DRAFT')}
                      <span className="ml-1 uppercase tracking-wider">{note.status || 'DRAFT'}</span>
                    </span>
                    <Link to={`/notes/${note.id}`} className="text-slate-400 hover:text-slate-600">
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
