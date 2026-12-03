import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { notesApi } from '../../api/notesApi';
import { ClinicalNote } from '../../types/api.types';
import { 
  ShieldCheck, 
  MessageSquare, 
  FileText,
  Heart,
  RefreshCw,
  BadgeCheck
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const PatientDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [notes, setNotes] = useState<ClinicalNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPatientData = async () => {
      try {
        const data = await notesApi.getNotes();
        // Patients only see finalized records
        setNotes(data.filter(n => n.status === 'FINALIZED'));
      } catch (error) {
        console.error('Failed to fetch patient data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchPatientData();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 p-6 lg:p-10">
      <div className="max-w-7xl mx-auto">
        <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-5xl font-black text-slate-900 tracking-tight">
              Hello, <span className="text-primary-600">{user?.name}</span>
            </h1>
            <p className="text-xl text-slate-500 mt-3 font-medium italic">Your verified health journey and clinical insights</p>
          </div>
          <div className="bg-emerald-50 border border-emerald-100 rounded-2xl px-6 py-3 flex items-center space-x-3">
            <ShieldCheck className="w-6 h-6 text-emerald-600" />
            <span className="text-emerald-700 font-black uppercase tracking-widest text-xs">Identity Verified</span>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Medical Records */}
          <div className="lg:col-span-2 space-y-8">
            <section className="bg-white rounded-[2.5rem] shadow-xl border border-slate-200 overflow-hidden">
              <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                <h2 className="text-2xl font-black text-slate-900 flex items-center">
                  <FileText className="w-8 h-8 mr-3 text-primary-600" />
                  Clinical Records
                </h2>
                <span className="px-4 py-1.5 bg-primary-100 text-primary-700 rounded-full text-[10px] font-black uppercase tracking-widest">
                  {notes.length} Total Records
                </span>
              </div>
              
              <div className="divide-y divide-slate-100">
                {loading ? (
                  <div className="p-20 text-center text-slate-400 font-bold uppercase tracking-widest">
                    <RefreshCw className="w-10 h-10 animate-spin mx-auto mb-4 opacity-20" />
                    Syncing Health Data...
                  </div>
                ) : notes.length === 0 ? (
                  <div className="p-20 text-center text-slate-400 italic">
                    No verified records available yet. Your doctor will release them once validated.
                  </div>
                ) : (
                  notes.map((note) => (
                    <Link key={note.id} to={`/notes/${note.id}`} className="block p-8 hover:bg-slate-50 transition-all group">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-6">
                          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-300 group-hover:bg-primary-50 group-hover:text-primary-600 transition-colors">
                            <Heart className="w-8 h-8" />
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-slate-900 group-hover:text-primary-600 transition-colors">{note.title || 'Medical Consultation'}</h3>
                            <p className="text-sm text-slate-400 mt-1 font-medium">{new Date(note.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <span className="flex items-center space-x-1 px-4 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest border border-emerald-100">
                            <BadgeCheck className="w-4 h-4" />
                            <span>Verified</span>
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <div className="space-y-10">
            <section className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden group">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary-600 rounded-full blur-3xl opacity-20 group-hover:opacity-40 transition-opacity" />
              <h3 className="text-2xl font-black mb-4 flex items-center">
                <MessageSquare className="w-7 h-7 mr-3 text-primary-400" />
                AI Health Guide
              </h3>
              <p className="text-slate-400 mb-8 leading-relaxed font-medium">
                Confused about a diagnosis? Ask the Enticlinx Assistant to explain medical terms in plain English.
              </p>
              <Link to="/chat" className="block w-full py-4 bg-white text-slate-900 rounded-2xl font-black uppercase tracking-widest text-center hover:bg-primary-600 hover:text-white transition-all transform active:scale-95 shadow-lg">
                Explain My Records
              </Link>
            </section>

            <section className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm">
              <h3 className="text-lg font-black text-slate-900 mb-6 uppercase tracking-tight border-b border-slate-100 pb-4">Compliance Status</h3>
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-bold text-sm">HIPAA Compliance</span>
                  <span className="text-emerald-600 font-black text-xs uppercase tracking-widest">Active</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-bold text-sm">Data Residency</span>
                  <span className="text-slate-900 font-black text-xs uppercase tracking-widest">Encrypted</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-bold text-sm">Patient Portal</span>
                  <span className="text-primary-600 font-black text-xs uppercase tracking-widest font-mono">v2.1.0</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
