import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Clock, ChevronRight, Plus, AlertCircle, Inbox } from 'lucide-react';
import { useNoteStore } from '../store/noteStore';
import { useAuthStore } from '../store/authStore';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { motion } from 'motion/react';
import { ROLES } from '../config/constants';

export const Dashboard = () => {
  const { notes, isLoading, error, fetchNotes, clearError } = useNoteStore();
  const { user } = useAuthStore();

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const isClinician = user?.role === ROLES.CLINICIAN;

  if (isLoading && notes.length === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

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

  return (
    <div className="space-y-12">
      <div className="flex items-end justify-between border-b border-base-800 pb-10">
        <div>
          <h1 className="text-5xl font-display font-bold tracking-tight text-ivory uppercase">Clinical Repository</h1>
          <p className="mt-3 text-[10px] font-bold tracking-[0.3em] text-clinical-accent uppercase">Active Documentation Stream • Real-time Analysis</p>
        </div>
        {isClinician && (
          <Link to="/notes/new">
            <Button size="lg" className="gap-4">
              <Plus className="h-4 w-4" />
              Initialize Analysis
            </Button>
          </Link>
        )}
      </div>

      {notes.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No Active Records"
          description="The clinical repository is currently empty. Initialize a new analysis to begin."
          action={
            isClinician ? (
              <Link to="/notes/new">
                <Button variant="secondary">Create First Note</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-px bg-base-800 border border-base-800 rounded-panel overflow-hidden shadow-2xl">
          {notes.map((note, index) => (
            <motion.div
              key={note.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Link to={`/notes/${note.id}`}>
                <div className="group flex items-center justify-between bg-base-950 p-8 transition-all duration-500 hover:bg-base-900 relative overflow-hidden">
                  <div className="absolute left-0 top-0 h-full w-1 bg-clinical-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="flex items-center gap-10 relative z-10">
                    <div className="flex h-14 w-14 items-center justify-center bg-base-900 border border-base-800 text-base-700 group-hover:border-clinical-accent/30 group-hover:text-clinical-accent transition-all duration-500 group-hover:scale-110">
                      <FileText className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-display font-bold tracking-wider text-ivory group-hover:text-clinical-accent transition-colors line-clamp-1 max-w-xl uppercase">
                        {note.title || 'Untitled Clinical Note'}
                      </h3>
                      <div className="mt-3 flex items-center gap-8">
                        <span className="flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-base-700 uppercase">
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
                            <span className="text-[10px] font-bold tracking-widest text-clinical-accent uppercase">
                              {Math.round(note.confidence * 100)}% Confidence
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 relative z-10">
                    <div className="hidden md:block text-right">
                      <p className="text-[9px] font-bold text-base-800 uppercase tracking-widest">Sequence ID</p>
                      <p className="text-[10px] font-bold text-base-700 uppercase tracking-tight">{note.id.split('-')[0]}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-base-800 transition-all duration-300 group-hover:text-clinical-accent group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-center gap-4 text-[10px] font-bold tracking-[0.4em] text-base-800 uppercase py-10">
        <div className="h-1 w-1 rounded-full bg-clinical-accent clinical-glow neural-activity" />
        Neural Engine Synchronized • PRO Simulator • Node 842-AX
      </div>
    </div>
  );
};
