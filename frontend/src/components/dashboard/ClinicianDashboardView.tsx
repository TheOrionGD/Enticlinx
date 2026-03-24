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
  const barColor = suggestion.confidence >= 0.85 ? 'bg-clinical-teal' : suggestion.confidence >= 0.7 ? 'bg-clinical-amber' : 'bg-base-600';

  return (
    <AnimatePresence>
      {suggestion.status !== 'rejected' && (
        <motion.div
          initial={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.25 }}
          className={cn(
            'border rounded-element p-4 transition-all',
            suggestion.status === 'accepted'
              ? 'bg-clinical-teal/5 border-clinical-teal/30'
              : 'bg-base-950 border-base-800'
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-bold text-clinical-amber tracking-widest uppercase">{suggestion.code}</span>
                <div className="flex-1 h-1 bg-base-800 rounded-none overflow-hidden">
                  <div className={cn('h-full', barColor)} style={{ width: `${suggestion.confidence * 100}%` }} />
                </div>
                <span className="text-[9px] font-bold text-base-600">{Math.round(suggestion.confidence * 100)}%</span>
              </div>
              <p className="text-[11px] text-warm-gray leading-relaxed">{suggestion.text}</p>
            </div>
            {suggestion.status === 'pending' ? (
              <div className="flex gap-1 flex-shrink-0">
                <button onClick={() => onAccept(suggestion.id)} className="flex items-center justify-center h-7 w-7 bg-clinical-teal/10 border border-clinical-teal/30 text-clinical-teal hover:bg-clinical-teal/20 transition-colors rounded-none">
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => onReject(suggestion.id)} className="flex items-center justify-center h-7 w-7 bg-clinical-rose/10 border border-clinical-rose/30 text-clinical-rose hover:bg-clinical-rose/20 transition-colors rounded-none">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Badge variant="success">Accepted</Badge>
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

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files).filter(f =>
      ['text/plain', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(f.type)
    );
    if (files.length === 0) {
      addToast({ type: 'error', title: 'Invalid file type', message: 'Please upload .txt, .pdf, or .docx files.' });
      return;
    }
    setUploadedFiles(prev => [...prev, ...files]);
    addToast({ type: 'success', title: `${files.length} file(s) queued`, message: 'Files ready for AI extraction.' });
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    setUploadedFiles(prev => [...prev, ...files]);
    addToast({ type: 'success', title: `${files.length} file(s) queued`, message: 'Files ready for AI extraction.' });
  };

  return (
    <div className="space-y-3">
      <label className="text-[10px] font-bold tracking-[0.2em] text-base-700 uppercase">Upload Clinical Documents</label>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'border-2 border-dashed rounded-panel p-6 text-center transition-all cursor-pointer',
          dragging ? 'border-clinical-accent/60 bg-clinical-accent/5' : 'border-base-800 hover:border-base-700'
        )}
      >
        <Upload className={cn('h-8 w-8 mx-auto mb-3 transition-colors', dragging ? 'text-clinical-accent' : 'text-base-700')} />
        <p className="text-[11px] font-bold text-base-600 uppercase tracking-widest">Drop files here or</p>
        <label className="mt-2 inline-block cursor-pointer text-[10px] font-bold text-clinical-accent hover:text-clinical-accent/80 tracking-widest uppercase">
          Browse Files
          <input type="file" multiple accept=".txt,.pdf,.doc,.docx" className="hidden" onChange={handleFileInput} />
        </label>
        <p className="mt-1 text-[9px] text-base-700 uppercase tracking-wider">Supported: .txt, .pdf, .docx</p>
      </div>
      {uploadedFiles.length > 0 && (
        <div className="space-y-1">
          {uploadedFiles.map((file, i) => (
            <div key={i} className="flex items-center justify-between bg-base-950 border border-base-800 px-3 py-2 rounded-none">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-clinical-teal" />
                <span className="text-[11px] font-medium text-ivory truncate max-w-40">{file.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[9px] font-bold text-base-600 uppercase">{(file.size / 1024).toFixed(1)}kb</span>
                <button onClick={() => setUploadedFiles(prev => prev.filter((_, idx) => idx !== i))} className="text-base-700 hover:text-clinical-rose transition-colors">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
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
  const [suggestions, setSuggestions] = useState<AiSuggestion[]>([
    { id: 1, text: 'Consider ICD-10 E11.9 — Type 2 diabetes mellitus without complications detected in recent note.', code: 'E11.9', confidence: 0.92, status: 'pending' },
    { id: 2, text: 'Hypertension pattern detected — ICD-10 I10 may apply. Verify as primary or secondary dx.', code: 'I10', confidence: 0.87, status: 'pending' },
    { id: 3, text: 'Social determinants screening recommended for improved compliance tracking.', code: 'Z59.9', confidence: 0.74, status: 'pending' },
  ]);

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
    dashboardApi.getAnalytics('clinician').then(setAnalytics).catch(() => {});
    fetchNotes();
  }, [fetchNotes]);

  const handleAccept = (id: number) => setSuggestions(prev => prev.map(s => s.id === id ? { ...s, status: 'accepted' } : s));
  const handleReject = (id: number) => setSuggestions(prev => prev.map(s => s.id === id ? { ...s, status: 'rejected' } : s));

  const filteredNotes = notes.filter(n =>
    n.title?.toLowerCase().includes(noteSearch.toLowerCase())
  );

  const timelineItems: TimelineItem[] = (analytics?.recent_notes || []).slice(0, 5).map((n: any) => ({
    title: n.title || 'Untitled Note',
    timestamp: n.created_at ? new Date(n.created_at).toLocaleDateString() : '',
    status: n.status === 'processed' ? 'completed' : 'pending',
  }));

  const kpiCards = [
    { label: 'Patients Handled', value: stats?.patients_handled ?? analytics?.own_notes ?? 0, icon: Users, color: 'text-clinical-teal' },
    { label: 'Notes Created', value: stats?.notes_created ?? analytics?.own_notes ?? 0, icon: FileText, color: 'text-clinical-accent' },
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
          ? <><Wifi className="h-3 w-3 text-clinical-teal" /><span className="text-[9px] font-bold text-clinical-teal uppercase tracking-widest">Live</span></>
          : <><WifiOff className="h-3 w-3 text-base-700" /><span className="text-[9px] font-bold text-base-700 uppercase tracking-widest">Offline</span></>
        }
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-6">
        {kpiCards.map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
            className="bg-base-900 border border-base-800 p-6 rounded-panel flex flex-col"
          >
            <div className="flex items-start justify-between">
              <p className="text-[9px] font-bold tracking-[0.3em] text-warm-gray uppercase">{card.label}</p>
              <div className={cn('p-2 bg-base-950 border border-base-800 rounded-none', card.color)}>
                <card.icon className="h-4 w-4" />
              </div>
            </div>
            <p className="text-4xl font-display font-bold text-ivory mt-4">{card.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Notes Table */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-bold tracking-[0.2em] text-ivory uppercase">Recent Notes</h2>
            <Link to="/notes/new">
              <Button size="sm">
                <Plus className="h-3.5 w-3.5 mr-2" />
                New Note
              </Button>
            </Link>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-base-700" />
            <input
              type="text"
              placeholder="Search notes..."
              value={noteSearch}
              onChange={e => setNoteSearch(e.target.value)}
              className="w-full bg-base-950 border border-base-800 pl-9 pr-4 py-2.5 text-[11px] font-medium text-ivory placeholder:text-base-700 focus:border-clinical-accent/50 focus:outline-none transition-all"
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
            <div className="grid gap-px bg-base-800 border border-base-800 rounded-panel overflow-hidden">
              {filteredNotes.map((note, index) => (
                <motion.div
                  key={note.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <Link to={`/notes/${note.id}`}>
                    <div className="group flex items-center justify-between bg-base-950 p-5 transition-all hover:bg-base-900 relative overflow-hidden">
                      <div className="absolute left-0 top-0 h-full w-0.5 bg-clinical-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 items-center justify-center bg-base-900 border border-base-800 text-base-700 group-hover:border-clinical-accent/30 group-hover:text-clinical-accent transition-all">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-display font-bold tracking-wider text-ivory group-hover:text-clinical-accent transition-colors line-clamp-1 uppercase">
                            {note.title || 'Untitled'}
                          </h3>
                          <div className="mt-1.5 flex items-center gap-4">
                            <span className="flex items-center gap-1 text-[9px] font-bold tracking-wider text-base-700 uppercase">
                              <span className="flex items-center gap-1 text-[9px] font-bold tracking-wider text-base-700 uppercase">
                                    <Clock className="h-2.5 w-2.5" />
                                    {new Date(note.created_at).toLocaleDateString()}
                                  </span>

                                  <Badge variant={getStatusVariant(note.status)}>
                                    {note.status.toUpperCase()}
                                  </Badge></span>
                            {note.confidence && (
                              <div className="flex items-center gap-1.5">
                                <div className="h-1 w-10 bg-base-800 overflow-hidden">
                                  <div className="h-full bg-clinical-accent" style={{ width: `${note.confidence * 100}%` }} />
                                </div>
                                <span className="text-[9px] font-bold text-clinical-accent">{Math.round(note.confidence * 100)}%</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-base-800 group-hover:text-clinical-accent group-hover:translate-x-1 transition-all" />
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
          <div className="bg-base-900 border border-base-800 rounded-panel p-5">
            <div className="flex items-center gap-2 mb-4">
              <Lightbulb className="h-4 w-4 text-clinical-amber" />
              <h3 className="text-[10px] font-bold tracking-[0.2em] text-ivory uppercase">AI ICD Suggestions</h3>
            </div>
            <div className="space-y-3">
              {suggestions.every(s => s.status === 'rejected') ? (
                <p className="text-[10px] font-bold text-base-700 uppercase tracking-widest text-center py-6">All suggestions dismissed</p>
              ) : (
                suggestions.map(s => (
                  <AiSuggestionCard key={s.id} suggestion={s} onAccept={handleAccept} onReject={handleReject} />
                ))
              )}
            </div>
          </div>

          {/* File Upload */}
          <div className="bg-base-900 border border-base-800 rounded-panel p-5">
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
