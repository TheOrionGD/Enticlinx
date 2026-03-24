import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Brain, AlertCircle, Inbox, Activity } from 'lucide-react';
import { useNoteStore } from '../store/noteStore';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfidenceMeter } from '../components/entity/ConfidenceMeter';
import { Entity } from '../types';
import { motion, AnimatePresence } from 'motion/react';

import { EntityHighlighter } from '../components/entity/EntityHighlighter';
import { ExplainabilityPanel } from '../components/entity/ExplainabilityPanel';

export const NoteDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentNote, currentEntities, isLoading, error, fetchNote, processNote, clearError } = useNoteStore();
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);

  useEffect(() => {
    if (id) fetchNote(id);
  }, [id, fetchNote]);

  if (isLoading && !currentNote) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error && !currentNote) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Record Retrieval Failure"
        description={error.message || "The requested clinical record could not be synchronized."}
        action={
          <Button onClick={() => navigate('/dashboard')}>
            Return to Repository
          </Button>
        }
      />
    );
  }

  if (!currentNote) {
    return (
      <EmptyState
        icon={Inbox}
        title="Record Not Found"
        description="The clinical sequence ID does not match any active records in the repository."
        action={
          <Button onClick={() => navigate('/dashboard')}>
            Return to Repository
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-12">
      <div className="flex items-end justify-between border-b border-base-800 pb-10">
        <div className="flex items-center gap-8">
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')} className="px-0 hover:bg-transparent text-base-700 hover:text-clinical-accent">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-5xl font-display font-bold tracking-tight text-ivory uppercase">Analysis Core</h1>
            <p className="mt-3 text-[10px] font-bold tracking-[0.3em] text-clinical-accent uppercase">
              Sequence ID: {currentNote.id.split('-')[0]} • {new Date(currentNote.created_at).toLocaleString().toUpperCase()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          {currentNote.status === 'pending' && (
            <Button size="lg" onClick={() => processNote(currentNote.id)} isLoading={isLoading} className="gap-4 min-w-[220px]">
              <Brain className="h-4 w-4" />
              Execute Extraction
            </Button>
          )}
          {currentNote.status === 'processed' && currentNote.confidence && (
            <div className="bg-base-900 border border-base-800 px-8 py-3 rounded-none min-w-[220px] shadow-inner">
              <ConfidenceMeter value={currentNote.confidence} />
            </div>
          )}
        </div>
      </div>

      {error && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-6 bg-clinical-rose/10 border border-clinical-rose/20 p-6 rounded-none"
        >
          <AlertCircle className="h-6 w-6 text-clinical-rose" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-clinical-rose uppercase tracking-[0.2em]">Neural Engine Failure</p>
            <p className="text-[12px] text-clinical-rose/80 font-medium mt-1 uppercase">{error.message}</p>
          </div>
          <button onClick={clearError} className="text-[10px] font-bold text-clinical-rose uppercase tracking-widest hover:underline">Dismiss</button>
        </motion.div>
      )}

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-10">
          <Card className="p-12 shadow-2xl relative overflow-hidden panel-clinical">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-clinical-accent/20 to-transparent" />
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 bg-clinical-accent clinical-glow neural-activity" />
                <h3 className="text-[11px] font-bold text-base-700 uppercase tracking-[0.4em]">Clinical Narrative Stream</h3>
              </div>
              <Badge variant={currentNote.status}>{currentNote.status.toUpperCase()}</Badge>
            </div>
            <div className="text-2xl leading-[2] text-ivory font-light selection:bg-clinical-accent/20">
              <EntityHighlighter 
                text={currentNote.content} 
                entities={currentEntities} 
                onEntityClick={setSelectedEntity}
                selectedEntityId={selectedEntity?.id}
              />
            </div>
          </Card>

          {currentNote.status === 'processed' && currentEntities.length === 0 && (
            <div className="p-16 text-center text-base-800 border-2 border-dashed border-base-800 rounded-none bg-base-900/20">
              <Inbox className="h-10 w-10 mx-auto mb-6 opacity-10" />
              <p className="text-[11px] font-bold tracking-[0.3em] uppercase">Zero Clinical Entities Identified in Current Sequence</p>
            </div>
          )}
        </div>

        <div className="space-y-10">
          <AnimatePresence mode="wait">
            {selectedEntity ? (
              <motion.div
                key={selectedEntity.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              >
                <ExplainabilityPanel entity={selectedEntity} />
              </motion.div>
            ) : (
              <div className="flex h-[500px] flex-col items-center justify-center p-12 text-center border-2 border-dashed border-base-800 rounded-none bg-base-900/10">
                <Activity className="mb-8 h-12 w-12 text-base-800 opacity-10 neural-activity" />
                <p className="text-[11px] font-bold tracking-[0.25em] text-base-700 uppercase leading-relaxed">
                  Awaiting Entity Selection<br />
                  <span className="text-[9px] opacity-50">Select highlighted text for neural analysis</span>
                </p>
              </div>
            )}
          </AnimatePresence>

          {currentNote.status === 'processed' && (
            <Card className="p-8 border-base-800 bg-base-900/30 panel-clinical">
              <div className="flex items-center gap-4 mb-6">
                <div className="h-2 w-2 bg-clinical-accent clinical-glow" />
                <p className="text-[10px] font-bold tracking-[0.3em] text-clinical-accent uppercase">Analysis Metadata</p>
              </div>
              <div className="space-y-5">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-[0.2em]">
                  <span className="text-base-700">Model Version</span>
                  <span className="text-ivory bg-base-800 px-2 py-0.5 rounded-none">v1-Neural-Engine</span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-[0.2em]">
                  <span className="text-base-700">Processed At</span>
                  <span className="text-warm-gray">{currentNote.processedAt ? new Date(currentNote.processedAt).toLocaleString().toUpperCase() : 'N/A'}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-[0.2em]">
                  <span className="text-base-700">Entity Count</span>
                  <span className="text-clinical-accent">{currentEntities.length} Identified</span>
                </div>
                <div className="pt-4 border-t border-base-800">
                  <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-[0.2em] text-base-800">
                    <span>Node ID</span>
                    <span>842-AX-9-PRO</span>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
