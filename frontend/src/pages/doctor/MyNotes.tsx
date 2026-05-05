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
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">My Notes</h1>
          <p className="text-text-secondary mt-1 font-medium">Browse and manage your personal clinical notes</p>
        </div>
        <Link to="/notes/new" className="flex items-center gap-2 bg-blue-slate text-light-cyan px-4 py-2 font-bold tracking-widest text-sm hover:bg-blue-slate transition-colors">
          <FileText className="h-4 w-4" />
          CREATE NOTE
        </Link>
      </div>

      <div className="bg-white border border-cool-steel p-4 flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-500" />
          <input 
            type="text" 
            placeholder="Search notes by title, patient name, or ID..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-light-cyan border border-cool-steel py-2 pl-10 pr-4 text-text-primary focus:border-blue-slate focus:outline-none transition-colors"
          />
        </div>
        
        <select 
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-light-cyan border border-cool-steel px-4 py-2 text-text-primary text-sm focus:border-blue-slate focus:outline-none"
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
        
        <button className="flex items-center gap-2 border border-cool-steel bg-light-cyan px-4 py-2 text-text-primary font-bold tracking-widest text-xs uppercase hover:border-blue-slate transition-colors">
          <Filter className="h-4 w-4" />
          Filter
        </button>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center p-12">
            <Spinner />
          </div>
        ) : filteredNotes.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No notes found"
            description={searchTerm || statusFilter !== 'all' ? "Try adjusting your search or filters." : "You haven't created any clinical notes yet."}
            action={!searchTerm && statusFilter === 'all' ? <Link to="/notes/new" className="text-blue-slate hover:text-jet-black font-bold tracking-widest text-sm uppercase">Create one now</Link> : undefined}
          />
        ) : (
          filteredNotes.map((note) => (
            <div key={note.id} className="bg-white border border-cool-steel p-4 hover:border-blue-slate/50 transition-colors group flex items-center justify-between">
              <div className="flex gap-6 items-center flex-1">
                <div className="h-12 w-12 bg-light-cyan border border-cool-steel flex items-center justify-center text-base-500 group-hover:text-blue-slate transition-colors shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="text-lg font-bold text-text-primary">{note.title}</h3>
                    {note.patient_name && <span className="text-xs font-mono text-base-500 bg-light-cyan px-1.5 py-0.5 border border-cool-steel">{note.patient_name}</span>}
                  </div>
                  <div className="flex gap-4 text-xs font-bold tracking-widest text-base-500 uppercase">
                    <span>ID: <span className="text-text-primary">{note.id.substring(0, 8)}...</span></span>
                    <span>•</span>
                    <span>Entities: <span className="text-jet-black">{note.entities?.length || 0}</span></span>
                    <span>•</span>
                    <span>{new Date(note.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <span className={`px-2.5 py-1 text-[10px] font-bold tracking-widest uppercase border ${
                  note.status === 'FINALIZED' ? 'text-emerald-600 border-emerald-600/30 bg-emerald-50' : 
                  note.status === 'ERROR' ? 'text-red-600 border-red-600/30 bg-red-600/5' :
                  note.status === 'AUDIT' ? 'text-blue-slate border-blue-slate/30 bg-blue-50' :
                  'text-slate-500 border-slate-300'
                }`}>
                  {note.status || 'DRAFT'}
                </span>


                <Link to={`/notes/${note.id}`} className="h-8 w-8 flex items-center justify-center border border-cool-steel bg-light-cyan text-base-500 hover:text-blue-slate hover:border-blue-slate transition-colors">
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

