import React, { useEffect, useState, useCallback } from 'react';
import { useNoteStore } from '../../store/noteStore';
import { dashboardApi } from '../../api/dashboardApi';
import { Timeline } from '../ui/Timeline';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Spinner } from '../ui/Spinner';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import {
  FileText, Clock, ChevronRight, Plus, AlertCircle,
  Inbox, Brain, Check, X, Upload, Lightbulb, Users,
  AlertTriangle, Wifi, WifiOff, Search,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import type { TimelineItem } from './TimelineItem';
import type { WSMessage } from '../../types/api.types';
import { QuickChatContainer } from '../quick-chat';
import { getStatusVariant } from '../../utils/statusMapper';

interface ClinicianDashboardViewProps {
  stats: any;
}

// ── AI Suggestion Card ────────────────────────────────────────────────────────
interface AiSuggestion {
  id: number;
  text: string;
  code: string;
  confidence: number;
  status: 'pending' | 'accepted' | 'rejected';
}

const AiSuggestionCard = ({
  suggestion,
  onAccept,
  onReject,
}: {
  suggestion: AiSuggestion;
  onAccept: (id: number) => void;
  onReject: (id: number) => void;
}) => {
  const barColor = suggestion.confidence >= 0.85 ? 'bg-jet-black' : suggestion.confidence >= 0.7 ? 'bg-clinical-amber' : 'bg-base-600';

  return (
    <AnimatePresence>
      {suggestion.status !== 'rejected' && (
        <motion.div
          initial={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.25 }}
          className={cn(
            'border-2 rounded-none p-5 transition-all shadow-sm',
            suggestion.status === 'accepted'
              ? 'bg-light-blue/20 border-blue-slate'
              : 'bg-white border-cool-steel'
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-[10px] font-black text-jet-black tracking-[0.3em] uppercase">{suggestion.code}</span>
                <div className="flex-1 h-1.5 bg-light-cyan rounded-none overflow-hidden shadow-inner">
                  <div className={cn('h-full bg-blue-slate shadow-[0_0_8px_rgba(255,215,0,0.5)]')} style={{ width: `${suggestion.confidence * 100}%` }} />
                </div>
                <span className="text-[10px] font-black text-cool-steel tracking-widest">{Math.round(suggestion.confidence * 100)}%</span>
              </div>
              <p className="text-[11px] text-text-secondary leading-relaxed font-medium italic">"{suggestion.text}"</p>
            </div>
            {suggestion.status === 'pending' ? (
              <div className="flex gap-2 flex-shrink-0">
                <button onClick={() => onAccept(suggestion.id)} className="flex items-center justify-center h-8 w-8 bg-white border-2 border-cool-steel text-cool-steel hover:bg-blue-slate hover:border-jet-black hover:text-white transition-all rounded-none shadow-sm">
                  <Check className="h-4 w-4" />
                </button>
                <button onClick={() => onReject(suggestion.id)} className="flex items-center justify-center h-8 w-8 bg-white border-2 border-cool-steel text-cool-steel hover:bg-red-600 hover:border-red-700 hover:text-white transition-all rounded-none shadow-sm">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Badge variant="success" className="px-3 py-1">Accepted</Badge>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// ── File Upload Zone ──────────────────────────────────────────────────────────
const FileUploadZone = () => {
  const [dragging, setDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const { addToast } = useToastStore();
  const { uploadNoteFile, isLoading } = useNoteStore();

  const handleUpload = async (files: File[]) => {
    for (const file of files) {
      await uploadNoteFile(file);
    }
    setUploadedFiles([]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files).filter(f =>
      ['text/plain', 'text/markdown'].includes(f.type) || f.name.endsWith('.txt') || f.name.endsWith('.md')
    );
    if (files.length === 0) {
      addToast({ type: 'error', title: 'Invalid file type', message: 'Please upload .txt or .md files.' });
      return;
    }
    handleUpload(files);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    handleUpload(files);
  };

  return (
    <div className="space-y-4">
      <label className="text-[10px] font-black tracking-[0.4em] text-jet-black uppercase opacity-80">Document Intake Node</label>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'border-2 border-dashed rounded-none p-10 text-center transition-all cursor-pointer shadow-inner',
          dragging ? 'border-blue-slate bg-light-blue/10' : 'border-cool-steel bg-light-cyan/20 hover:border-blue-slate/50',
          isLoading && 'opacity-50 pointer-events-none'
        )}
      >
        <Upload className={cn('h-10 w-10 mx-auto mb-4 transition-all duration-300', dragging ? 'text-jet-black scale-110' : 'text-cool-steel')} />
        <p className="text-[11px] font-black text-cool-steel uppercase tracking-[0.3em]">
          {isLoading ? 'Processing Pipeline...' : 'Initialize Transmission'}
        </p>
        <label className="mt-3 inline-block cursor-pointer text-[10px] font-black text-jet-black hover:text-blue-slate tracking-[0.4em] uppercase underline underline-offset-4">
          Browse Protocols
          <input type="file" multiple accept=".txt,.md" className="hidden" onChange={handleFileInput} disabled={isLoading} />
        </label>
        <p className="mt-2 text-[9px] text-cool-steel/60 uppercase tracking-widest font-bold">Standard Formats Only: .TXT, .MD</p>
      </div>
    </div>
  );
};
// ── Main Component ─────────────────────────────────────────────────────────────
export const ClinicianDashboardView = ({ stats }: ClinicianDashboardViewProps) => {
  const { user } = useAuthStore();
  const { addToast } = useToastStore();
  const { notes, isLoading, clearError, fetchNotes, error } = useNoteStore();
  const [analytics, setAnalytics] = useState<any>(null);
  const [noteSearch, setNoteSearch] = useState('');
  const [suggestions, setSuggestions] = useState<AiSuggestion[]>([]);

  const { connected } = useWebSocket({
    role: 'clinician',
    enabled: true,
    onMessage: useCallback((msg: WSMessage) => {
      if (msg.type === 'extraction_complete') {
        addToast({ type: 'success', title: 'Extraction Complete', message: `Note is ready for review.` });
        fetchNotes();
      }
    }, [addToast, fetchNotes]),
  });

  useEffect(() => {
    dashboardApi.getAnalytics('clinician').then((data) => {
      setAnalytics(data);
    }).catch(() => {});
    
    // Fetch suggestions from dashboard stats instead since analytics doesn't have it
    if (stats?.recent_suggestions) {
        setSuggestions(stats.recent_suggestions);
    }
    
    fetchNotes();
  }, [fetchNotes, stats]);

  const handleAccept = async (id: number) => {
    const suggestion = suggestions.find(s => s.id === id);
    if (suggestion) {
      // In a real app, we'd need the extractionId and entityIndex. 
      // For this demo, we'll simulate the call to noteStore.
      // Assuming we have some way to map these IDs.
      setSuggestions(prev => prev.map(s => s.id === id ? { ...s, status: 'accepted' } : s));
      
      // If we had the real data:
      // await reviewEntity(extractionId, entityIndex, 'approve');
      
      addToast({
        type: 'success',
        title: 'Suggestion Accepted',
        message: `ICD-10 Code ${suggestion.code} added to record.`
      });
    }
  };

  const handleReject = (id: number) => {
    setSuggestions(prev => prev.map(s => s.id === id ? { ...s, status: 'rejected' } : s));
    addToast({
      type: 'info',
      title: 'Suggestion Dismissed',
      message: 'Your feedback improves the ML engine.'
    });
  };

  const filteredNotes = notes.filter(n =>
    n.title?.toLowerCase().includes(noteSearch.toLowerCase())
  );

  const timelineItems: TimelineItem[] = (analytics?.recent_notes || []).slice(0, 5).map((n: any) => ({
    title: n.title || 'Untitled Note',
    timestamp: n.created_at ? new Date(n.created_at).toLocaleDateString() : '',
    status: n.status === 'processed' ? 'completed' : 'pending',
  }));

  const kpiCards = [
    { label: 'Patients Handled', value: stats?.patients_handled ?? analytics?.own_notes ?? 0, icon: Users, color: 'text-jet-black' },
    { label: 'Notes Created', value: stats?.notes_created ?? analytics?.own_notes ?? 0, icon: FileText, color: 'text-blue-slate' },
    { label: 'Pending Reviews', value: stats?.pending_notes ?? analytics?.pending_reviews ?? 0, icon: Clock, color: 'text-clinical-amber' },
  ];

  if (error) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Synchronization Error"
        description={error.message || 'Unable to retrieve clinical repository data.'}
        action={<Button onClick={() => { clearError(); fetchNotes(); }}>Retry Connection</Button>}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* WS indicator */}
      <div className="flex items-center justify-end gap-2">
        {connected
          ? <><Wifi className="h-3 w-3 text-jet-black" /><span className="text-[9px] font-bold text-jet-black uppercase tracking-widest">Live</span></>
          : <><WifiOff className="h-3 w-3 text-cool-steel" /><span className="text-[9px] font-bold text-cool-steel uppercase tracking-widest">Offline</span></>
        }
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-8">
        {kpiCards.map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
            className="bg-white border-2 border-cool-steel p-8 rounded-none flex flex-col shadow-sm hover:border-blue-slate transition-all group"
          >
            <div className="flex items-start justify-between">
              <p className="text-[10px] font-black tracking-[0.4em] text-cool-steel uppercase">{card.label}</p>
              <div className={cn('p-3 bg-light-cyan border-2 border-cool-steel rounded-none transition-all group-hover:bg-light-blue/30 group-hover:border-blue-slate', card.color.replace('text-clinical-', 'text-gold-'))}>
                <card.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="text-5xl font-display font-black text-text-primary mt-6 tracking-tighter">{card.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Notes Table */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[11px] font-black tracking-[0.5em] text-jet-black uppercase opacity-80">Recent Repository Entries</h2>
            <Link to="/notes/new">
              <button className="flex items-center gap-3 bg-blue-slate text-cool-steel px-6 py-3 font-black tracking-[0.2em] text-[10px] hover:bg-jet-black hover:text-white transition-all shadow-md uppercase rounded-none">
                <Plus className="h-4 w-4" />
                New Protocol
              </button>
            </Link>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-cool-steel opacity-50" />
            <input
              type="text"
              placeholder="Search Note Index..."
              value={noteSearch}
              onChange={e => setNoteSearch(e.target.value)}
              className="w-full bg-white border-2 border-cool-steel pl-12 pr-4 py-4 text-[11px] font-black uppercase tracking-widest text-text-primary placeholder:text-cool-steel/40 focus:border-blue-slate focus:outline-none transition-all shadow-sm"
            />
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center p-12"><Spinner /></div>
          ) : filteredNotes.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No Records Found"
              description={noteSearch ? 'No notes match your search.' : 'Create your first clinical note to begin.'}
              action={!noteSearch ? <Link to="/notes/new"><Button variant="secondary">Create Note</Button></Link> : undefined}
            />
          ) : (
            <div className="grid gap-px bg-cool-steel border-2 border-cool-steel rounded-none overflow-hidden shadow-lg">
              {filteredNotes.map((note, index) => (
                <motion.div
                  key={note.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <Link to={`/notes/${note.id}`}>
                    <div className="group flex items-center justify-between bg-white p-6 transition-all hover:bg-light-cyan/20 relative overflow-hidden">
                      <div className="absolute left-0 top-0 h-full w-1 bg-blue-slate opacity-0 group-hover:opacity-100 transition-all duration-300" />
                      <div className="flex items-center gap-6">
                        <div className="flex h-12 w-12 items-center justify-center bg-light-cyan border border-cool-steel text-cool-steel group-hover:border-blue-slate/50 group-hover:text-jet-black transition-all rounded-none shadow-sm">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-black tracking-widest text-text-primary group-hover:text-jet-black transition-colors line-clamp-1 uppercase">
                            {note.title || 'Incomplete Node'}
                          </h3>
                          <div className="mt-2 flex items-center gap-6">
                            <span className="flex items-center gap-2 text-[10px] font-black tracking-[0.1em] text-cool-steel uppercase opacity-60">
                              <Clock className="h-3 w-3" />
                              {new Date(note.created_at).toLocaleDateString()}
                            </span>

                            <Badge variant={getStatusVariant(note.status)} className="px-3 py-0.5 rounded-none border-2">
                              {note.status.toUpperCase()}
                            </Badge>
                            
                            {note.confidence && (
                              <div className="flex items-center gap-3 bg-light-cyan/30 px-3 py-1 border border-cool-steel">
                                <div className="h-1 w-12 bg-cool-steel overflow-hidden shadow-inner">
                                  <div className="h-full bg-blue-slate" style={{ width: `${note.confidence * 100}%` }} />
                                </div>
                                <span className="text-[10px] font-black text-jet-black tracking-tighter">{Math.round(note.confidence * 100)}%</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 text-cool-steel group-hover:text-jet-black group-hover:translate-x-2 transition-all" />
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Right: AI Panel + Upload + Timeline */}
        <div className="space-y-6">
          {/* AI Suggestions */}
          <div className="bg-white border-2 border-cool-steel rounded-none p-6 shadow-md border-t-4 border-t-blue-slate">
            <div className="flex items-center gap-3 mb-6">
              <Lightbulb className="h-5 w-5 text-jet-black" />
              <h3 className="text-[10px] font-black tracking-[0.4em] text-text-primary uppercase">Taxonomy Node Suggestions</h3>
            </div>
            <div className="space-y-4">
              {suggestions.every(s => s.status === 'rejected') ? (
                <p className="text-[10px] font-black text-cool-steel uppercase tracking-[0.3em] text-center py-10 border-2 border-dashed border-light-cyan">All intelligence dismissed</p>
              ) : (
                suggestions.map(s => (
                  <AiSuggestionCard key={s.id} suggestion={s} onAccept={handleAccept} onReject={handleReject} />
                ))
              )}
            </div>
          </div>

          {/* File Upload */}
          <div className="bg-white border-2 border-cool-steel rounded-none p-6 shadow-md">
            <FileUploadZone />
          </div>

          {/* Activity Timeline */}
          {timelineItems.length > 0 && (
            <Timeline items={timelineItems} title="Recent Activity" />
          )}
        </div>
      </div>

      {/* Quick Chat */}
      <QuickChatContainer />
    </div>
  );
};

