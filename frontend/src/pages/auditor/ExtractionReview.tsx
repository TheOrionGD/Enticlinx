import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, AlertTriangle, MessageSquare, ArrowLeft } from 'lucide-react';
import { LivePresence } from '../../components/collaboration/LivePresence';
import { NoteComments } from '../../components/collaboration/NoteComments';
import { auditApi, AuditReview } from '../../api/auditApi';
import { extractionApi } from '../../api/extractionApi';
import { Spinner } from '../../components/ui/Spinner';
import { useToastStore } from '../../store/toastStore';
import { cn } from '../../lib/utils';

export const ExtractionReview = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [review, setReview] = useState<AuditReview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const { addToast } = useToastStore();

  const fetchReview = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const data = await auditApi.getReview(id);
      setReview(data);
    } catch (error) {
      console.error('Failed to fetch review:', error);
      addToast({
        type: 'error',
        title: 'Sync Error',
        message: 'Could not retrieve note for review.'
      });
      navigate('/auditor/queue');
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate, addToast]);

  useEffect(() => {
    fetchReview();
  }, [fetchReview]);

  const handleAction = async (action: 'approve' | 'reject') => {
    if (!id) return;
    try {
      await auditApi.performReview(id, { action });
      addToast({
        type: 'success',
        title: action === 'approve' ? 'Review Approved' : 'Review Flagged',
        message: `Action recorded for note ${review?.note_id}`
      });
      navigate('/auditor/queue');
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Action Failed',
        message: 'Could not process review decision.'
      });
    }
  };

  const handleEntityAction = async (entityIndex: number, action: 'approve' | 'reject') => {
    if (!id) return;
    try {
      await extractionApi.performReview(id, { action, entityIndex });
      
      // Optimistically update UI
      setReview(prev => {
        if (!prev) return prev;
        const newEntities = [...prev.entities];
        // We can add a review_status property to entities if needed, 
        // or just show a toast for now as the backend handles the mapping.
        return { ...prev };
      });

      addToast({
        type: 'success',
        title: action === 'approve' ? 'Entity Approved' : 'Entity Rejected',
        message: `Action recorded for: ${review?.entities[entityIndex]?.text}`
      });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Action Failed',
        message: 'Could not process entity review.'
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!review) return null;

  return (
    <div className="space-y-6">
      <NoteComments isOpen={isCommentsOpen} onClose={() => setIsCommentsOpen(false)} noteId={review.note_id} />
      
      <div className="flex items-center gap-4 mb-2">
        <button 
          onClick={() => navigate('/auditor/queue')}
          className="p-3 bg-white border-2 border-silver-medium text-silver-dark hover:text-gold-dark hover:border-gold-medium transition-all shadow-sm"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div>
          <span className="text-[10px] font-black tracking-[0.4em] text-gold-dark uppercase mb-2 block">Synchronous Audit Protocol</span>
          <div className="flex items-center gap-6">
            <h1 className="text-4xl font-display font-black text-text-primary tracking-tight uppercase">
              NODE: {review.note_id.slice(0, 8).toUpperCase()}
            </h1>
            <LivePresence noteId={review.note_id} />
          </div>
        </div>
      </div>

      <div className="flex items-end justify-between border-b-4 border-silver-medium pb-8">
        <div className="text-silver-dark text-[11px] font-black uppercase tracking-[0.2em]">
          Source Node: <span className="text-text-primary px-2 bg-silver-light">{review.note.title.toUpperCase()}</span> // Auditor: <span className="text-gold-dark">{review.note.created_by.toUpperCase()}</span>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setIsCommentsOpen(true)}
            className="flex items-center gap-3 border-2 border-silver-medium bg-white text-silver-dark px-6 py-3 font-black tracking-widest text-[10px] uppercase hover:border-gold-medium hover:text-gold-dark transition-all shadow-sm"
          >
            <MessageSquare className="h-4 w-4" />
            Discuss
          </button>
          <button 
            onClick={() => handleAction('reject')}
            className="flex items-center gap-3 border-2 border-red-300 bg-red-50 text-red-700 px-8 py-3 font-black tracking-widest text-[10px] uppercase hover:bg-red-600 hover:text-white hover:border-red-600 transition-all shadow-md"
          >
            <AlertTriangle className="h-4 w-4" />
            Node Conflict
          </button>
          <button 
            onClick={() => handleAction('approve')}
            className="flex items-center gap-3 bg-gold-medium border-2 border-gold-dark text-silver-dark px-8 py-3 font-black tracking-widest text-[10px] uppercase hover:bg-gold-dark hover:text-white transition-all shadow-md"
          >
            <CheckCircle2 className="h-4 w-4" />
            Commit Sequence
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border-2 border-silver-medium p-8 h-[650px] overflow-y-auto shadow-sm rounded-none">
          <h2 className="text-[10px] font-black tracking-[0.4em] text-silver-dark uppercase mb-6 sticky top-0 bg-white pb-3 border-b-2 border-silver-light z-10">Sequence Content</h2>
          <div className="text-text-primary leading-[1.8] text-[15px] font-medium whitespace-pre-wrap selection:bg-gold-light/40">
            {review.note.content || "No clinical text content provided."}
          </div>
        </div>

        <div className="bg-white border-2 border-silver-medium p-8 h-[650px] flex flex-col shadow-sm rounded-none">
          <h2 className="text-[10px] font-black tracking-[0.4em] text-silver-dark uppercase mb-6 shrink-0 border-b-2 border-silver-light pb-3">Detected Intelligence</h2>
          
          <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
            {isLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-32 bg-silver-light/50 border border-silver-medium animate-pulse" />
                ))}
              </div>
            ) : (
              review.entities.map((ent, i) => (
                <div key={i} className="border-2 border-silver-medium bg-silver-light/10 p-6 relative group hover:border-gold-medium transition-all shadow-sm">
                  <div className="flex justify-between items-start mb-4">
                    <span className={cn(
                      "text-[9px] font-black tracking-[0.3em] uppercase px-3 py-1 border-2",
                      ent.type === 'PROBLEM' ? 'text-red-700 border-red-200 bg-red-50' :
                      ent.type === 'ANATOMY' ? 'text-gold-dark border-gold-medium/30 bg-gold-light/20' :
                      'text-silver-dark border-silver-medium bg-white'
                    )}>
                      {ent.type}
                    </span>
                    <div className="flex items-center gap-2">
                       <span className="text-[10px] font-black text-silver-dark uppercase tracking-widest opacity-60">Confidence: {Math.round((review.confidence_scores?.[i] || 0) * 100)}%</span>
                    </div>
                  </div>
                  <p className="text-xl font-black text-text-primary group-hover:text-gold-dark transition-colors tracking-tight">{ent.text}</p>
                  {ent.icd_code && (
                    <p className="text-[11px] font-black text-silver-dark mt-3 uppercase tracking-widest">Suggested Registry: <span className="text-gold-dark bg-gold-light/30 px-2 py-0.5 border border-gold-medium/20">{ent.icd_code}</span></p>
                  )}
                  
                  <div className="mt-6 flex gap-3">
                    <button 
                      onClick={() => handleEntityAction(i, 'approve')}
                      className="flex-1 border-2 border-silver-medium text-silver-dark py-3 text-[10px] font-black tracking-[0.2em] uppercase hover:bg-gold-medium hover:text-silver-dark hover:border-gold-dark transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Validate
                    </button>
                    <button 
                      onClick={() => handleEntityAction(i, 'reject')}
                      className="flex-1 border-2 border-silver-medium text-silver-dark py-3 text-[10px] font-black tracking-[0.2em] uppercase hover:bg-red-600 hover:text-white hover:border-red-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Flag
                    </button>
                  </div>
                </div>
              ))
            )}
            {review.entities.length === 0 && (
              <div className="py-20 text-center text-silver-dark italic border border-dashed border-silver-medium rounded">
                No entities were extracted from this note.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

