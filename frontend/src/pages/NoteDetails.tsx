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
          <Button onClick={() => navigate('/')}>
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
          <Button onClick={() => navigate('/')}>
            Return to Repository
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-12">
      <div className="flex items-end justify-between border-b-4 border-silver-medium pb-12">
        <div className="flex items-center gap-10">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="px-0 hover:bg-transparent text-silver-dark hover:text-gold-dark transition-all">
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <div>
            <h1 className="text-6xl font-display font-black tracking-tight text-text-primary uppercase leading-tight">Neural Intelligence Node</h1>
            <p className="mt-4 text-[10px] font-black tracking-[0.4em] text-gold-dark uppercase flex items-center gap-3">
              <span className="h-1.5 w-1.5 bg-gold-medium animate-pulse rounded-none" />
              Sequence ID: {currentNote.id.split('-')[0]} // Synchronized At: {new Date(currentNote.created_at).toLocaleString().toUpperCase()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-8">
          {currentNote.status === 'pending' && (
            <Button size="lg" onClick={() => processNote(currentNote.id)} isLoading={isLoading} className="gap-4 min-w-[260px] bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-white rounded-none font-black tracking-widest text-[11px] uppercase h-14 shadow-lg">
              <Brain className="h-5 w-5" />
              Initialize Analysis
            </Button>
          )}
          {currentNote.status === 'processed' && currentNote.confidence && (
            <div className="bg-white border-2 border-silver-medium px-10 py-4 rounded-none min-w-[260px] shadow-sm flex items-center justify-center">
              <ConfidenceMeter value={currentNote.confidence} />
            </div>
          )}
        </div>
      </div>

      {error && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-8 bg-red-50 border-2 border-red-200 p-8 rounded-none shadow-sm"
        >
          <AlertCircle className="h-8 w-8 text-red-600" />
          <div className="flex-1">
            <p className="text-[10px] font-black text-red-700 uppercase tracking-[0.3em]">Core Intelligence Breach</p>
            <p className="text-[13px] text-red-600 font-bold mt-2 uppercase tracking-wide">{error.message}</p>
          </div>
          <button onClick={clearError} className="px-6 py-3 border-2 border-red-300 text-[10px] font-black text-red-700 uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all">Dismiss Warning</button>
        </motion.div>
      )}

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-10">
          <Card className="p-16 border-2 border-silver-medium shadow-[0_32px_64px_-12px_rgba(0,0,0,0.1)] rounded-none relative overflow-hidden bg-white">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-gold-medium/0 via-gold-medium to-gold-medium/0" />
            <div className="flex items-center justify-between mb-12">
              <div className="flex items-center gap-4">
                <div className="h-2 w-2 bg-gold-medium animate-pulse shadow-[0_0_12px_#ffd700]" />
                <h3 className="text-[11px] font-black text-silver-dark uppercase tracking-[0.5em]">Patient Intelligence Stream</h3>
              </div>
              <Badge variant={currentNote.status || 'pending'} className="px-4 py-1.5 border-2 font-black tracking-widest text-[10px]">{(currentNote.status || 'pending').toUpperCase()}</Badge>
            </div>
            <div className="text-3xl leading-[2.2] text-text-primary font-medium selection:bg-gold-light/40">
              <EntityHighlighter 
                text={currentNote.content} 
                entities={currentEntities} 
                onEntityClick={setSelectedEntity}
                selectedEntityId={selectedEntity?.id}
              />
            </div>
          </Card>

          {currentNote.status === 'processed' && currentEntities.length === 0 && (
            <div className="p-16 text-center text-silver-medium border-2 border-dashed border-silver-medium rounded-none bg-white/20">
              <Inbox className="h-10 w-10 mx-auto mb-6 opacity-10" />
              <p className="text-[11px] font-bold tracking-[0.3em] uppercase">Zero Clinical Entities Identified in Current Sequence</p>
            </div>
          )}
        </div>

        <div className="space-y-10">
          {currentNote.status === 'processed' && (
            <Card className="p-10 border-2 border-silver-medium bg-white rounded-none shadow-sm">
              <div className="flex items-center gap-5 mb-8">
                <div className="h-2.5 w-2.5 bg-gold-medium shadow-[0_0_10px_#ffd700]" />
                <p className="text-[11px] font-black tracking-[0.4em] text-gold-dark uppercase">AI Analysis Summary</p>
              </div>
              <div className="grid gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-none border border-silver-light bg-silver-light/80 p-5">
                    <p className="text-[9px] font-black uppercase tracking-[0.4em] text-silver-dark">Average Confidence</p>
                    <p className="mt-4 text-3xl font-black text-text-primary">
                      {currentNote.confidence !== null ? `${Math.round(currentNote.confidence * 100)}%` : 'N/A'}
                    </p>
                  </div>
                  <div className="rounded-none border border-silver-light bg-silver-light/80 p-5">
                    <p className="text-[9px] font-black uppercase tracking-[0.4em] text-silver-dark">Processing Latency</p>
                    <p className="mt-4 text-3xl font-black text-text-primary">
                      {currentNote.latencyMs !== null ? `${currentNote.latencyMs} ms` : 'Pending'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-none border border-silver-light bg-silver-light/80 p-5">
                    <p className="text-[9px] font-black uppercase tracking-[0.4em] text-silver-dark">Entity Matches</p>
                    <p className="mt-4 text-3xl font-black text-text-primary">{currentEntities.length}</p>
                  </div>
                  <div className="rounded-none border border-silver-light bg-silver-light/80 p-5">
                    <p className="text-[9px] font-black uppercase tracking-[0.4em] text-silver-dark">Model Version</p>
                    <p className="mt-4 text-3xl font-black text-text-primary">{currentNote.modelVersion || 'Local-BioBERT'}</p>
                  </div>
                </div>
                <div className="rounded-none border border-silver-light bg-silver-light/80 p-5">
                  <p className="text-[9px] font-black uppercase tracking-[0.4em] text-silver-dark">Top Entities</p>
                  <div className="mt-4 space-y-3">
                    {currentEntities.slice(0, 3).map((entity) => (
                      <div key={`${entity.text}-${entity.type}`} className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-text-primary">{entity.text}</p>
                          <p className="text-[10px] uppercase tracking-[0.3em] text-silver-dark">{entity.type}</p>
                        </div>
                        <span className="text-[11px] font-black uppercase text-gold-dark">{Math.round(entity.confidence * 100)}%</span>
                      </div>
                    ))}
                    {currentEntities.length === 0 && (
                      <p className="text-sm text-silver-dark">No entities were extracted from this record.</p>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )}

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
              <div className="flex h-[550px] flex-col items-center justify-center p-16 text-center border-2 border-dashed border-silver-medium rounded-none bg-silver-light/20">
                <Activity className="mb-10 h-16 w-16 text-silver-medium animate-pulse" />
                <p className="text-[12px] font-black tracking-[0.3em] text-silver-dark uppercase leading-relaxed">
                  Initializing Probe...<br />
                  <span className="text-[10px] text-gold-dark mt-4 block">Select intelligence node for deep analysis</span>
                </p>
              </div>
            )}
          </AnimatePresence>

          {currentNote.status === 'processed' && (
            <Card className="p-10 border-2 border-silver-medium bg-white rounded-none shadow-sm">
              <div className="flex items-center gap-5 mb-8">
                <div className="h-2.5 w-2.5 bg-gold-medium shadow-[0_0_10px_#ffd700]" />
                <p className="text-[11px] font-black tracking-[0.4em] text-gold-dark uppercase">Node Metadata</p>
              </div>
              <div className="space-y-6">
                <div className="flex justify-between items-center text-[11px] font-black uppercase tracking-[0.2em]">
                  <span className="text-silver-dark">Core Engine</span>
                  <span className="text-text-primary bg-silver-light px-3 py-1 border border-silver-medium">v2.4-GOLD</span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-[0.2em]">
                  <span className="text-silver-dark">Processed</span>
                  <span className="text-text-primary">{currentNote.processedAt ? new Date(currentNote.processedAt).toLocaleString().toUpperCase() : 'QUEUED'}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-[0.2em]">
                  <span className="text-silver-dark">Extraction Density</span>
                  <span className="text-gold-dark">{currentEntities.length} Positive Matches</span>
                </div>
                <div className="pt-6 border-t-2 border-silver-light">
                  <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-[0.4em] text-silver-dark opacity-50">
                    <span>Synchronicity Index</span>
                    <span>842-AX-9-GOLD</span>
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

