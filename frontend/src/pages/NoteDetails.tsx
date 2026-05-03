import { useEffect, useState, Suspense, lazy } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Brain, Activity, ShieldCheck, Database, History, CheckCircle2 } from 'lucide-react';
import { useNoteStore } from '../store/noteStore';
import { useAuthStore } from '../store/authStore';
import { Card, CardSkeleton } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Entity } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { EntityHighlighter } from '../components/entity/EntityHighlighter';

const ReviewPanel = lazy(() => import('../components/entity/ReviewPanel').then(m => ({ default: m.ReviewPanel })));

export const NoteDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { currentNote, currentEntities, isLoading, error, fetchNote, processNote, updateStatus } = useNoteStore();
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);

  useEffect(() => {
    if (id) fetchNote(id);
  }, [id, fetchNote]);

  // Handle Initialize Analysis with optimistic state transition
  const handleStartAnalysis = async () => {
    if (!id) return;
    await processNote(id);
  };

  const handleSubmitForAudit = async () => {
    if (!id) return;
    await updateStatus(id, 'AUDITED');
  };

  const handleApprove = async () => {
    if (!id) return;
    await updateStatus(id, 'APPROVED');
  };

  if (isLoading && !currentNote) {
    return <NoteDetailsLoading />;
  }

  if (!currentNote) return null;

  return (
    <div className="flex h-[calc(100vh-6rem)] -m-12 overflow-hidden bg-light-cyan/5">
      {/* ═════════════════════════════════════════════════════════
          LEFT SIDEBAR: SYSTEM METADATA & AUDIT
          ═════════════════════════════════════════════════════════ */}
      <aside className="w-80 border-r-2 border-cool-steel bg-white flex flex-col hidden xl:flex">
        <div className="p-8 border-b-2 border-cool-steel bg-light-cyan/10">
          <div className="flex items-center gap-3 mb-6">
            <Database className="h-4 w-4 text-blue-slate" />
            <h3 className="text-[10px] font-black tracking-[0.3em] text-jet-black uppercase">Node Repository</h3>
          </div>
          <div className="space-y-4">
            <div className="p-4 border border-cool-steel/30 bg-white shadow-sm">
              <p className="text-[9px] font-black text-cool-steel uppercase tracking-widest mb-1">Sequence Status</p>
              <Badge 
                variant={
                  currentNote.status === 'APPROVED' ? 'success' : 
                  currentNote.status === 'PROCESSING' ? 'processing' : 
                  currentNote.status === 'ERROR' ? 'error' : 'pending'
                } 
                className="rounded-none border-2"
              >
                {currentNote.status.toUpperCase()}
              </Badge>

            </div>
            <div className="p-4 border border-cool-steel/30 bg-white shadow-sm">
              <p className="text-[9px] font-black text-cool-steel uppercase tracking-widest mb-1">Created At</p>
              <p className="text-[11px] font-bold text-jet-black">{new Date(currentNote.created_at).toLocaleString().toUpperCase()}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <History className="h-3 w-3 text-cool-steel" />
              <p className="text-[9px] font-black tracking-[0.2em] text-cool-steel uppercase">Real-time Audit Log</p>
            </div>
            <div className="space-y-4 border-l-2 border-light-cyan pl-4">
              <div className="relative">
                <p className="text-[10px] font-bold text-jet-black">SYSTEM</p>
                <p className="text-[9px] text-cool-steel">Node Initialized // SHA-256 Verified</p>
                <div className="absolute -left-[1.35rem] top-1 h-2 w-2 bg-blue-slate" />
              </div>
              {currentNote.status === 'PROCESSING' && (
                <div className="relative">
                  <p className="text-[10px] font-bold text-blue-slate uppercase">Bio-Transformer</p>
                  <p className="text-[9px] text-blue-slate animate-pulse">Neural Extraction in progress...</p>
                  <div className="absolute -left-[1.35rem] top-1 h-2 w-2 bg-blue-slate animate-ping" />
                </div>
              )}
              {['REVIEWED', 'AUDITED', 'APPROVED'].includes(currentNote.status) && (
                <div className="relative">
                  <p className="text-[10px] font-bold text-jet-black uppercase">Bio-Transformer</p>
                  <p className="text-[9px] text-cool-steel">Extraction Complete // {currentEntities.length} Entities</p>
                  <div className="absolute -left-[1.35rem] top-1 h-2 w-2 bg-success-green clinical-glow" />
                </div>
              )}
              {currentNote.status === 'AUDITED' && (
                <div className="relative">
                  <p className="text-[10px] font-bold text-jet-black uppercase">Clinician Validation</p>
                  <p className="text-[9px] text-cool-steel">Submitted for Final Audit</p>
                  <div className="absolute -left-[1.35rem] top-1 h-2 w-2 bg-blue-slate" />
                </div>
              )}
              {currentNote.status === 'APPROVED' && (
                <div className="relative">
                  <p className="text-[10px] font-bold text-success-green uppercase font-black">Audit Verified</p>
                  <p className="text-[9px] text-success-green">Record Committed to Registry</p>
                  <div className="absolute -left-[1.35rem] top-1 h-2 w-2 bg-success-green clinical-glow" />
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* ═════════════════════════════════════════════════════════
          MAIN CONTENT: CLINICAL FOCUS MODE
          ═════════════════════════════════════════════════════════ */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">
        <header className="h-24 border-b-2 border-cool-steel px-12 flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-8">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="px-0 hover:bg-transparent">
              <ArrowLeft className="h-6 w-6 text-cool-steel hover:text-blue-slate transition-colors" />
            </Button>
            <div className="flex flex-col">
              <div className="flex items-center gap-4">
                <h1 className="text-2xl font-display font-black text-jet-black uppercase tracking-tight leading-none">
                  {currentNote.title || 'Untitled Clinical Sequence'}
                </h1>
                <Badge 
                  variant={
                    currentNote.status === 'APPROVED' ? 'success' : 
                    currentNote.status === 'PROCESSING' ? 'processing' : 
                    currentNote.status === 'ERROR' ? 'error' : 'pending'
                  }
                  className={`px-3 py-1 text-[10px] font-black tracking-widest uppercase border-2 ${
                    currentNote.status === 'AUDITED' ? 'border-amber-500 text-amber-600 bg-amber-50' : 
                    currentNote.status === 'REVIEWED' ? 'border-blue-slate text-blue-slate bg-blue-50' : ''
                  }`}
                >
                  {currentNote.status}
                </Badge>

              </div>
              <p className="text-[9px] font-black tracking-[0.4em] text-blue-slate uppercase mt-1">
                Node ID: {currentNote.id.split('-')[0]} // Precision Mode: Active
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {currentNote.status === 'DRAFT' && (user?.role === 'nurse' || user?.role === 'doctor') && (
              <Button 
                onClick={handleStartAnalysis} 
                isLoading={isLoading}
                className="bg-blue-slate text-white h-12 px-8 rounded-none border-2 border-blue-slate hover:bg-jet-black transition-all shadow-lg shadow-blue-slate/20"
              >
                <Brain className="h-4 w-4 mr-3" />
                Initialize Neural Analysis
              </Button>
            )}

            {currentNote.status === 'REVIEWED' && user?.role === 'doctor' && (
              <Button 
                onClick={handleSubmitForAudit} 
                isLoading={isLoading}
                className="bg-jet-black text-white h-12 px-8 rounded-none border-2 border-jet-black hover:bg-blue-slate transition-all shadow-lg shadow-black/20"
              >
                <ShieldCheck className="h-4 w-4 mr-3" />
                Submit for Audit
              </Button>
            )}

            {currentNote.status === 'AUDITED' && (user?.role === 'auditor' || user?.role === 'coder') && (
              <Button 
                onClick={handleApprove} 
                isLoading={isLoading}
                className="bg-success-green text-white h-12 px-8 rounded-none border-2 border-jet-black hover:bg-jet-black transition-all shadow-lg shadow-success-green/20"
              >
                <CheckCircle2 className="h-4 w-4 mr-3" />
                Approve & Commit
              </Button>
            )}


            {currentNote.status === 'PROCESSING' && (
              <div className="flex items-center gap-4 bg-blue-slate/5 px-6 py-3 border border-blue-slate/20">
                <div className="h-2 w-2 bg-blue-slate rounded-full animate-ping" />
                <span className="text-[10px] font-black tracking-widest text-blue-slate uppercase">AI ANALYZING...</span>
              </div>
            )}
            <div className="h-10 w-px bg-cool-steel mx-2" />
            <ShieldCheck className="h-5 w-5 text-success-green clinical-glow" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-12 lg:p-20 custom-scrollbar">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl mx-auto"
          >
            <Card className="p-16 shadow-none border-none relative overflow-visible bg-transparent">
              {/* Clinical Aesthetic Details */}
              <div className="absolute -left-12 top-0 h-full w-px bg-gradient-to-b from-transparent via-cool-steel/30 to-transparent" />
              <div className="absolute top-0 left-0 w-12 h-12 border-t-2 border-l-2 border-blue-slate/20" />
              
              <div className="flex items-center gap-4 mb-12">
                <Activity className="h-4 w-4 text-blue-slate animate-pulse" />
                <p className="text-[10px] font-black tracking-[0.5em] text-cool-steel uppercase">Narrative Stream</p>
              </div>

              <div className="text-3xl leading-[2.4] text-text-primary font-medium selection:bg-blue-slate/10 tracking-tight">
                <EntityHighlighter 
                  text={currentNote.content} 
                  entities={currentEntities} 
                  onEntityClick={setSelectedEntity}
                  selectedEntityId={selectedEntity?.id}
                />
              </div>
            </Card>
          </motion.div>
        </div>
      </main>

      {/* ═════════════════════════════════════════════════════════
          RIGHT SIDEBAR: REVIEW PANEL (Lazy Loaded)
          ═════════════════════════════════════════════════════════ */}
      <aside className="w-[480px] bg-white hidden lg:block">
        <Suspense fallback={<ReviewPanelSkeleton />}>
          {['REVIEWED', 'AUDITED', 'APPROVED'].includes(currentNote.status) ? (
            <ReviewPanel 
              noteId={currentNote.id} 
              entities={currentEntities}
              onSelectEntity={setSelectedEntity}
              selectedEntityId={selectedEntity?.id}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12 text-center bg-light-cyan/5">
              <div className="h-16 w-16 bg-cool-steel/10 flex items-center justify-center animate-pulse mb-8">
                <Brain className="h-8 w-8 text-cool-steel/40" />
              </div>
              <p className="text-[11px] font-black tracking-[0.3em] text-cool-steel uppercase">
                {currentNote.status === 'PROCESSING' ? 'Neural Engine Active' : 'Awaiting Neural Processing'}<br />
                <span className="text-[9px] opacity-60 mt-2 block">
                  {currentNote.status === 'PROCESSING' ? 'Extracting clinical intelligence...' : 'Initialize analysis to populate validation queue'}
                </span>
              </p>
            </div>
          )}
        </Suspense>
      </aside>
    </div>
  );
};

const NoteDetailsLoading = () => (
  <div className="flex h-[calc(100vh-6rem)] -m-12 overflow-hidden">
    <div className="w-80 border-r-2 border-cool-steel bg-white p-8 space-y-8 hidden xl:block">
      <CardSkeleton className="h-32" />
      <CardSkeleton className="h-64" />
    </div>
    <div className="flex-1 bg-white p-20 space-y-12">
      <div className="h-12 w-1/3 bg-cool-steel/10 animate-pulse" />
      <div className="space-y-6">
        <div className="h-8 w-full bg-cool-steel/5 animate-pulse" />
        <div className="h-8 w-full bg-cool-steel/5 animate-pulse" />
        <div className="h-8 w-3/4 bg-cool-steel/5 animate-pulse" />
      </div>
    </div>
    <div className="w-[480px] border-l-2 border-cool-steel bg-white hidden lg:block">
      <ReviewPanelSkeleton />
    </div>
  </div>
);

const ReviewPanelSkeleton = () => (
  <div className="h-full p-8 space-y-8 bg-white border-l-2 border-cool-steel">
    <div className="h-24 w-full bg-cool-steel/10 animate-pulse" />
    <div className="space-y-4">
      {[1, 2, 3, 4].map(i => (
        <div key={i} className="h-24 w-full bg-cool-steel/5 animate-pulse border border-cool-steel/20" />
      ))}
    </div>
  </div>
);
