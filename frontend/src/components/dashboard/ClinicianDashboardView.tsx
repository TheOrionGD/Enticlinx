import React, { useEffect, useState } from 'react';
import { useNoteStore } from '../../store/noteStore';
import { dashboardApi } from '../../api/dashboardApi';
import { Chart } from '../ui/Chart';
import { Timeline } from '../ui/Timeline';
import { FileText, Clock, ChevronRight, Plus, AlertCircle, Inbox, Activity, Brain, Lightbulb, Target } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Spinner } from '../ui/Spinner';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';

interface ClinicianAnalytics {
  own_notes: number;
  pending_reviews: number;
  recent_notes: Array<{
    title: string;
    created_at: string;
    status: string;
  }>;
}

interface ClinicianDashboardViewProps {
  stats: any;
}

export const ClinicianDashboardView = ({ stats }: ClinicianDashboardViewProps) => {
  const [analytics, setAnalytics] = useState<ClinicianAnalytics | null>(null);
  const [aiSuggestionsLoading, setAiSuggestionsLoading] = useState(false);
  const { notes, isLoading, clearError, fetchNotes, error } = useNoteStore();

  useEffect(() => {
    dashboardApi.getAnalytics('clinician').then(setAnalytics);
    fetchNotes();
  }, [fetchNotes]);

  const mockAiSuggestions = [
    { id: 1, text: 'Consider ICD-10 E11.9 for diabetes mention in Note #123', confidence: 0.92 },
    { id: 2, text: 'Hypertension J45.9 pattern detected - verify primary dx', confidence: 0.87 },
    { id: 3, text: 'Add social determinants screening for patient compliance', confidence: 0.78 },
  ];

  const handleAiSuggestion = (suggestion: any) => {
    setAiSuggestionsLoading(true);
    setTimeout(() => setAiSuggestionsLoading(false), 2000);
  };

  if (error) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="System Synchronization Error"
        description={error.message || "Unable to retrieve clinical repository data."}
        action={
          <Button onClick={() => { clearError(); fetchNotes(); }}>
            Retry Connection
          </Button>
        }
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-4">
        <Spinner />
        <p className="text-base-600 text-sm font-medium">
          Loading clinical repository...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Clinician Mini Stats */}
      <div className="grid grid-cols-3 gap-6">
        <div className="bg-base-900 border border-base-800 p-6 rounded-panel flex flex-col items-center">
          <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2">My Notes Processed</p>
          <p className="text-3xl font-display font-bold text-clinical-teal">{stats?.processedNotes || 0}</p>
        </div>
        <div className="bg-base-900 border border-base-800 p-6 rounded-panel flex flex-col items-center">
          <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2">My Entities Found</p>
          <p className="text-3xl font-display font-bold text-clinical-violet">{stats?.totalEntities || 0}</p>
        </div>
        <div className="bg-base-900 border border-base-800 p-6 rounded-panel flex flex-col items-center">
          <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2">Avg extraction Conf.</p>
          <p className="text-3xl font-display font-bold text-clinical-rose">{Math.round((stats?.averageConfidence || 0) * 100)}%</p>
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-base-800 pb-4">
        <h2 className="text-xl font-display font-bold text-ivory tracking-wide uppercase">Repository Notes</h2>
      </div>

      {(notes || []).length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No Active Records"
          description="The clinical repository is currently empty. Initialize a new analysis to begin."
          action={
            <Link to="/notes/new">
              <Button variant="secondary">Create First Note</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-px bg-base-800 border border-base-800 rounded-panel overflow-hidden shadow-xl">
          {(notes || []).map((note, index) => (
            <motion.div
              key={note.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Link to={`/notes/${note.id}`}>
                <div className="group flex items-center justify-between bg-base-950 p-6 transition-all duration-500 hover:bg-base-900 relative overflow-hidden">
                  <div className="absolute left-0 top-0 h-full w-1 bg-clinical-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="flex items-center gap-6 relative z-10">
                    <div className="flex h-12 w-12 items-center justify-center bg-base-900 border border-base-800 text-base-700 group-hover:border-clinical-accent/30 group-hover:text-clinical-accent transition-all duration-500 group-hover:scale-110">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-display font-bold tracking-wider text-ivory group-hover:text-clinical-accent transition-colors line-clamp-1 max-w-xl uppercase">
                        {note.title || 'Untitled Clinical Note'}
                      </h3>
                      <div className="mt-2 flex items-center gap-6">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.2em] text-base-700 uppercase">
                          <Clock className="h-3 w-3" />
                          {new Date(note.createdAt).toLocaleDateString()}
                        </span>
                        <Badge variant={note.status}>
                          {note.status.toUpperCase()}
                        </Badge>
                        {note.confidence && (
                          <div className="flex items-center gap-2">
                            <div className="h-1 w-12 bg-base-800 rounded-none overflow-hidden">
                              <div 
                                className="h-full bg-clinical-accent" 
                                style={{ width: `${note.confidence * 100}%` }} 
                              />
                            </div>
                            <span className="text-[9px] font-bold tracking-widest text-clinical-accent uppercase">
                              {Math.round(note.confidence * 100)}% Conf
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-base-800 transition-all duration-300 group-hover:text-clinical-accent group-hover:translate-x-1" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
