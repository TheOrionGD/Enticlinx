import React, { useEffect, useState } from 'react';
import { FileText, Search, Filter, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useNoteStore } from '../../store/noteStore';
import { Link } from 'react-router-dom';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { getStatusVariant } from '../../utils/statusMapper';

export const MyNotes = () => {
  const { user } = useAuthStore();
  const { notes, isLoading, fetchNotes } = useNoteStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const filteredNotes = notes.filter(note => {
    const matchesSearch =
      note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (note.patient_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      note.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || note.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-bold text-slate-900 tracking-tight">My Notes</h1>
            <p className="text-slate-600 mt-1 font-medium">Browse and manage your personal clinical notes</p>
          </div>
          <Link to="/notes/new" className="flex items-center justify-center gap-2 bg-blue-slate text-slate-50 px-6 py-3 font-bold tracking-widest text-sm uppercase hover:bg-blue-slate/90 transition-colors rounded-lg shadow-sm">
            <FileText className="h-4 w-4" />
            Create Note
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border p-4 md:p-6 mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search notes by title, patient name, or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 py-3 pl-10 pr-4 text-slate-900 focus:border-blue-slate focus:outline-none transition-colors rounded-lg"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 px-4 py-3 text-slate-900 focus:border-blue-slate focus:outline-none transition-colors rounded-lg"
            >
              <option value="all">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="CREATED">Created</option>
              <option value="AI_PROCESSED">AI Processed</option>
              <option value="DOCTOR_REVIEW">Doctor Review</option>
              <option value="AUDIT">Audit</option>
              <option value="FINALIZED">Finalized</option>
              <option value="ERROR">Error</option>
            </select>

            <button className="flex items-center justify-center gap-2 border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700 font-bold tracking-widest text-xs uppercase hover:border-blue-slate hover:bg-slate-100 transition-colors rounded-lg">
              <Filter className="h-4 w-4" />
              Filter
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {isLoading ? (
            <div className="flex justify-center p-12">
              <div className="h-8 w-8 border-4 border-blue-slate border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm border p-12 text-center">
              <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-900 mb-2">{searchTerm || statusFilter !== 'all' ? 'No matching notes' : 'No notes yet'}</h3>
              <p className="text-slate-500 mb-6">
                {searchTerm || statusFilter !== 'all' ? 'Try adjusting your search or filters.' : 'You haven\'t created any clinical notes yet.'}
              </p>
              {!searchTerm && statusFilter === 'all' && (
                <Link to="/notes/new" className="inline-block bg-blue-slate text-slate-50 px-6 py-3 font-bold tracking-widest text-sm uppercase rounded-lg hover:bg-blue-slate/90 transition-colors">
                  Create one now
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredNotes.map((note) => (
                <div key={note.id} className="bg-white rounded-2xl shadow-sm border p-6 hover:border-blue-slate/50 hover:shadow-md transition-all">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-6">
                      <div className="h-12 w-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 group-hover:text-blue-slate transition-colors shrink-0">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-bold text-slate-900">{note.title}</h3>
                          {note.patient_name && <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">{note.patient_name}</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <span>ID: <span className="font-mono text-slate-700">{note.id.substring(0, 8)}...</span></span>
                          <span className="text-slate-300">•</span>
                          <span>Entities: <span className="font-semibold text-slate-700">{note.entities?.length || 0}</span></span>
                          <span className="text-slate-300">•</span>
                          <span>{new Date(note.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className={`px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-widest uppercase whitespace-nowrap ${
                        note.status === 'FINALIZED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 
                        note.status === 'ERROR' ? 'bg-red-50 text-red-700 border border-red-100' :
                        note.status === 'AUDIT' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                        'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        {note.status || 'DRAFT'}
                      </span>
                      <a href={`/notes/${note.id}`} className="h-10 w-10 flex items-center justify-center border border-slate-200 bg-slate-50 text-slate-400 hover:text-blue-slate hover:border-blue-slate hover:bg-slate-100 transition-colors rounded-lg">
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                        </svg>
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


