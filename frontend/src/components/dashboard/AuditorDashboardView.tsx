import React, { useState, useEffect, useCallback } from 'react';
import {
  Clock, AlertCircle, CheckCircle2, XCircle, FileText,
  Activity, ChevronRight, AlertTriangle, History,
  Edit3, Check, X, Wifi, WifiOff, Search, RefreshCw,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { EmptyState } from '../ui/EmptyState';
import { Timeline } from '../ui/Timeline';
import { motion, AnimatePresence } from 'motion/react';
import { useAuditStore } from '../../store/auditStore';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useToastStore } from '../../store/toastStore';
import { auditApi } from '../../api/auditApi';
import { cn } from '../../lib/utils';
import type { AuditReview, AuditorStats } from '../../types/api.types';
import type { WSMessage } from '../../types/api.types';
import type { TimelineItem } from './TimelineItem';
import { QuickChatContainer } from '../quick-chat';

interface AuditorDashboardViewProps {
  stats: AuditorStats;
}

// ── ICD Alert Banner ──────────────────────────────────────────────────────────
const IcdAlertBanner = ({ reviews }: { reviews: AuditReview[] }) => {
  const lowConfidence = reviews.filter(r => r.average_confidence < 0.70);
  const missingCodes = reviews.filter(r => !r.icd_codes || r.icd_codes.length === 0);

  if (lowConfidence.length === 0 && missingCodes.length === 0) return null;

  return (
    <div className="space-y-3">
      {lowConfidence.length > 0 && (
        <div className="flex items-center gap-4 bg-gold-light/20 border border-gold-medium/30 px-6 py-4 rounded-none shadow-sm">
          <AlertTriangle className="h-4 w-4 text-gold-dark flex-shrink-0" />
          <p className="text-[10px] font-black text-gold-dark uppercase tracking-[0.4em]">
            {lowConfidence.length} NODE{lowConfidence.length > 1 ? 'S' : ''} WITH LOW AI CONFIDENCE — MANUAL VERIFICATION REQUIRED
          </p>
        </div>
      )}
      {missingCodes.length > 0 && (
        <div className="flex items-center gap-4 bg-silver-light border border-silver-medium px-6 py-4 rounded-none shadow-sm border-l-4 border-l-gold-medium">
          <AlertCircle className="h-4 w-4 text-silver-dark flex-shrink-0" />
          <p className="text-[10px] font-black text-silver-dark uppercase tracking-[0.4em]">
            {missingCodes.length} EXTRACTION{missingCodes.length > 1 ? 'S' : ''} WITH MISSING ICD CODES — COMPLETION MANDATORY
          </p>
        </div>
      )}
    </div>
  );
};

// ── Review Modal ──────────────────────────────────────────────────────────────
const ReviewModal = ({
  review,
  onClose,
  onAction,
}: {
  review: AuditReview;
  onClose: () => void;
  onAction: (id: string, action: 'approve' | 'reject' | 'edit', corrections?: Record<string, string>) => Promise<void>;
}) => {
  const [codes, setCodes] = useState<string[]>(review.icd_codes || []);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [loading, setLoading] = useState<'approve' | 'reject' | 'edit' | null>(null);

  const handleSaveCode = (idx: number) => {
    const updated = [...codes];
    updated[idx] = editValue.trim();
    setCodes(updated);
    setEditingIdx(null);
  };

  const handleAction = async (action: 'approve' | 'reject' | 'edit') => {
    setLoading(action);
    const corrections: Record<string, string> = {};
    codes.forEach((code, i) => {
      if (code !== (review.icd_codes || [])[i]) {
        corrections[`code_${i}`] = code;
      }
    });
    try {
      await onAction(review.id, action, Object.keys(corrections).length ? corrections : undefined);
      onClose();
    } finally {
      setLoading(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white border-2 border-silver-medium rounded-none w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-8 border-b border-silver-medium bg-silver-light/30 flex-shrink-0">
          <div>
            <h2 className="text-xl font-display font-black text-text-primary uppercase tracking-widest leading-none mb-2">
              {review.note?.title || 'Clinical Data Node Review'}
            </h2>
            <div className="flex items-center gap-6 mt-1">
              <span className="text-[10px] font-black text-gold-dark uppercase tracking-[0.3em] bg-gold-medium/10 px-2 py-0.5">
                Confidence Level: {Math.round(review.average_confidence * 100)}%
              </span>
              <span className="text-[10px] font-black text-silver-dark uppercase tracking-[0.3em]">
                {new Date(review.created_at).toLocaleString()}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-silver-dark hover:text-text-primary transition-colors p-2">
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-silver-medium">
          {/* Left: Note content */}
          <div className="p-8">
            <h3 className="text-[10px] font-black text-silver-dark uppercase tracking-[0.3em] mb-6">Source Clinical Document</h3>
            <div className="bg-silver-light/10 border-2 border-silver-medium p-6 rounded-none text-sm text-text-primary leading-relaxed max-h-96 overflow-y-auto italic font-medium shadow-inner">
              {review.note?.content || 'Reference node empty.'}
            </div>
            {review.entities && review.entities.length > 0 && (
              <div className="mt-8">
                <h4 className="text-[10px] font-black text-gold-dark uppercase tracking-[0.3em] mb-4">Extracted Intelligence</h4>
                <div className="flex flex-wrap gap-2">
                  {review.entities.slice(0, 12).map((entity: any, i: number) => (
                    <span key={i} className="text-[9px] font-black px-3 py-1.5 bg-white border border-silver-medium text-text-secondary rounded-none uppercase tracking-widest shadow-sm">
                      {entity.text} <span className="text-gold-dark opacity-70">({entity.type})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: ICD code editor */}
          <div className="p-8 bg-silver-light/5">
            <h3 className="text-[10px] font-black text-silver-dark uppercase tracking-[0.3em] mb-6">Taxonomy Correction (ICD)</h3>
            {codes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-silver-medium rounded-none bg-white">
                <AlertCircle className="h-8 w-8 text-gold-dark mb-4 opacity-40" />
                <p className="text-[10px] font-black text-gold-dark uppercase tracking-[0.4em]">No Taxonomy Nodes Identified</p>
              </div>
            ) : (
              <div className="space-y-3">
                {codes.map((code, idx) => (
                  <div key={idx} className="flex items-center gap-4 bg-white border border-silver-medium px-5 py-4 rounded-none shadow-sm group/item">
                    <div className="flex-1">
                      {editingIdx === idx ? (
                        <input
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          className="w-full bg-transparent border-b-2 border-gold-medium text-text-primary text-sm font-black focus:outline-none pb-0.5 uppercase tracking-widest"
                          autoFocus
                          onKeyDown={e => e.key === 'Enter' && handleSaveCode(idx)}
                        />
                      ) : (
                        <span className="text-sm font-black text-gold-dark tracking-[0.2em] uppercase">{code}</span>
                      )}
                    </div>
                    {/* Confidence bar */}
                    <div className="flex items-center gap-3">
                      <div className="h-1 w-20 bg-silver-light overflow-hidden shadow-inner">
                        <div
                          className="h-full bg-gold-medium shadow-[0_0_8px_rgba(255,215,0,0.6)]"
                          style={{ width: `${(review.confidence_scores?.[idx] || 0) * 100}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-black text-silver-dark tracking-widest">
                        {Math.round((review.confidence_scores?.[idx] || 0) * 100)}%
                      </span>
                    </div>
                    {editingIdx === idx ? (
                      <div className="flex gap-2">
                        <button onClick={() => handleSaveCode(idx)} className="text-green-600 hover:bg-green-50 p-1.5 transition-colors">
                          <Check className="h-5 w-5" />
                        </button>
                        <button onClick={() => setEditingIdx(null)} className="text-red-600 hover:bg-red-50 p-1.5 transition-colors">
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => { setEditingIdx(idx); setEditValue(code); }} className="text-silver-dark hover:text-gold-dark transition-colors p-1.5 border border-transparent hover:border-gold-medium/30 hover:bg-gold-light/20">
                        <Edit3 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex gap-4 justify-end p-8 border-t-2 border-silver-medium bg-silver-light/40 flex-shrink-0">
          <Button variant="outline" onClick={onClose} disabled={!!loading} className="px-8 border-2 font-black tracking-widest text-[10px] uppercase h-12">Cancel</Button>
          {codes.some((code, i) => code !== (review.icd_codes || [])[i]) && (
            <Button
              variant="secondary"
              onClick={() => handleAction('edit')}
              isLoading={loading === 'edit'}
              className="px-8 border-2 border-gold-dark text-gold-dark font-black tracking-widest text-[10px] uppercase h-12 hover:bg-gold-light"
            >
              <Edit3 className="h-4 w-4 mr-3" />
              Commit Edits
            </Button>
          )}
          <Button
            variant="danger"
            onClick={() => handleAction('reject')}
            isLoading={loading === 'reject'}
            className="px-8 font-black tracking-widest text-[10px] uppercase h-12 bg-red-600 hover:bg-red-700"
          >
            <XCircle className="h-4 w-4 mr-3" />
            Reject
          </Button>
          <Button
            onClick={() => handleAction('approve')}
            isLoading={loading === 'approve'}
            className="px-8 bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-white font-black tracking-widest text-[10px] uppercase h-12 shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 mr-3" />
            Authorize
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// ── Audit History ─────────────────────────────────────────────────────────────
const AuditHistoryPanel = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    auditApi.getMyReviews()
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center p-12"><Spinner /></div>;

  if (history.length === 0) {
    return <EmptyState icon={History} title="No Review History" description="Your completed reviews will appear here." />;
  }

  const timelineItems: TimelineItem[] = history.slice(0, 8).map(item => ({
    title: `${(item.audit_history?.action || 'reviewed').toUpperCase()} — ${item.note?.title || 'Extraction'}`,
    timestamp: item.audit_history?.timestamp
      ? new Date(item.audit_history.timestamp).toLocaleString()
      : '',
    status: item.audit_history?.action === 'approve' ? 'approved'
      : item.audit_history?.action === 'reject' ? 'rejected'
      : 'completed',
  }));

  return <Timeline items={timelineItems} title="Recent Audit Activity" />;
};

// ── Main Component ─────────────────────────────────────────────────────────────
export const AuditorDashboardView = ({ stats }: AuditorDashboardViewProps) => {
  const [selectedReview, setSelectedReview] = useState<AuditReview | null>(null);
  const [selectedTab, setSelectedTab] = useState<'queue' | 'history' | 'alerts'>('queue');
  const [reviewSearch, setReviewSearch] = useState('');
  const { reviews, isLoading, error, fetchPendingReviews, performReview } = useAuditStore();
  const { addToast } = useToastStore();

  const { connected } = useWebSocket({
    role: 'auditor',
    enabled: true,
    onMessage: useCallback((msg: WSMessage) => {
      if (msg.type === 'audit_update') {
        addToast({ type: 'info', title: 'Queue Updated', message: 'A review action was just performed.' });
        fetchPendingReviews();
      }
    }, [addToast, fetchPendingReviews]),
  });

  useEffect(() => { fetchPendingReviews(); }, []);

  const handleReviewAction = async (id: string, action: 'approve' | 'reject' | 'edit', corrections?: Record<string, string>) => {
    await performReview(id, action, corrections);
    addToast({
      type: action === 'approve' ? 'success' : action === 'reject' ? 'error' : 'info',
      title: `Review ${action}d`,
      message: `Extraction has been ${action}d successfully.`,
    });
    fetchPendingReviews();
  };

  const filteredReviews = reviews.filter(r =>
    (r.note?.title || '').toLowerCase().includes(reviewSearch.toLowerCase())
  );

  const lowConfidenceCount = reviews.filter(r => r.average_confidence < 0.70).length;
  const missingCodesCount = reviews.filter(r => !r.icd_codes || r.icd_codes.length === 0).length;
  const alertCount = lowConfidenceCount + missingCodesCount;

  const kpiCards = [
    { label: 'Pending Reviews', value: stats.pending_reviews, icon: Clock, color: 'text-clinical-amber' },
    { label: 'Approved', value: stats.approved, icon: CheckCircle2, color: 'text-gold-dark' },
    { label: 'Rejected', value: stats.rejected, icon: XCircle, color: 'text-red-600' },
    { label: 'Edited', value: stats.edited, icon: Edit3, color: 'text-clinical-violet' },
  ];

  if (error) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Audit System Error"
        description="Unable to load the review queue."
        action={<Button onClick={() => fetchPendingReviews()}>Retry</Button>}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* WS status */}
      <div className="flex items-center justify-end gap-2">
        {connected
          ? <><Wifi className="h-3 w-3 text-gold-dark" /><span className="text-[9px] font-bold text-gold-dark uppercase tracking-widest">Live</span></>
          : <><WifiOff className="h-3 w-3 text-silver-dark" /><span className="text-[9px] font-bold text-silver-dark uppercase tracking-widest">Offline</span></>}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
            className="bg-white border-2 border-silver-medium p-6 rounded-none shadow-sm hover:border-gold-medium transition-all group"
          >
            <div className="flex items-start justify-between">
              <p className="text-[10px] font-black tracking-[0.3em] text-silver-dark uppercase">{card.label}</p>
              <div className={cn('p-2 bg-silver-light border border-silver-medium group-hover:bg-gold-medium/10 group-hover:border-gold-medium transition-colors', card.color.replace('text-clinical-', 'text-gold-'))}>
                <card.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="text-4xl font-display font-black text-text-primary mt-4 tracking-tighter">{card.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-silver-medium gap-6">
        {[
          { key: 'queue' as const, label: 'Review Queue' },
          { key: 'history' as const, label: 'Audit History' },
          { key: 'alerts' as const, label: `Alerts${alertCount > 0 ? ` (${alertCount})` : ''}` },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setSelectedTab(tab.key)}
            className={cn(
              'pb-5 text-[10px] font-black tracking-[0.25em] uppercase transition-all border-b-4',
              selectedTab === tab.key
                ? 'border-gold-medium text-text-primary'
                : 'border-transparent text-silver-dark hover:text-text-primary hover:border-silver-medium'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* Review Queue */}
        {selectedTab === 'queue' && (
          <motion.div key="queue" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            {/* Alerts banner */}
            <IcdAlertBanner reviews={reviews} />

            {/* Search + Refresh */}
            <div className="flex items-center gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-silver-dark" />
                <input
                  type="text"
                  placeholder="Filter clinical queue by title..."
                  value={reviewSearch}
                  onChange={e => setReviewSearch(e.target.value)}
                  className="w-full bg-white border-2 border-silver-medium pl-12 pr-4 py-3 text-[11px] font-black uppercase tracking-widest text-text-primary placeholder:text-silver-dark/50 focus:border-gold-medium focus:outline-none transition-all shadow-sm"
                />
              </div>
              <button
                onClick={fetchPendingReviews}
                className="flex items-center gap-3 border-2 border-silver-medium bg-white px-6 py-3 text-[10px] font-black text-silver-dark hover:text-gold-dark hover:border-gold-medium transition-all uppercase tracking-[0.2em] shadow-sm"
              >
                <RefreshCw className="h-4 w-4" />
                Synchronize
              </button>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center p-20"><Spinner /></div>
            ) : filteredReviews.length === 0 ? (
              <EmptyState icon={FileText} title="No Pending Reviews" description={reviewSearch ? 'No reviews match your search.' : 'All extractions have been processed.'} />
            ) : (
              <div className="space-y-2">
                {filteredReviews.map((review, index) => (
                  <motion.div
                    key={review.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className={cn(
                      'group bg-white border-2 p-6 hover:bg-silver-light/20 transition-all shadow-sm hover:shadow-md rounded-none',
                      review.average_confidence < 0.70 ? 'border-gold-medium/30 bg-gold-light/5' : 'border-silver-medium'
                    )}
                  >
                    <div className="flex items-start justify-between gap-6">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-4 mb-3">
                          <h3 className="font-black text-text-primary uppercase tracking-tight text-lg">{review.note?.title || 'External Document Node'}</h3>
                          {review.average_confidence < 0.70 && (
                            <span className="flex items-center gap-1.5 text-[9px] font-black text-gold-dark uppercase tracking-[0.3em] bg-gold-medium/10 px-2 py-0.5 border border-gold-medium/20">
                              <AlertTriangle className="h-3 w-3" />
                              Low Confidence
                            </span>
                          )}
                          {(!review.icd_codes || review.icd_codes.length === 0) && (
                            <span className="flex items-center gap-1.5 text-[9px] font-black text-silver-dark uppercase tracking-[0.3em] bg-silver-light px-2 py-0.5 border border-silver-medium">
                              <AlertCircle className="h-3 w-3" />
                              Missing Taxonomy
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-6 text-[10px] font-black text-silver-dark uppercase tracking-[0.2em] mb-4">
                          <span className="flex items-center gap-2 bg-silver-light/50 px-3 py-1 border border-silver-medium">
                            <Activity className="h-3 w-3 opacity-50" />
                            CONF: {Math.round(review.average_confidence * 100)}%
                          </span>
                          <span className="opacity-60">{new Date(review.created_at).toLocaleDateString()}</span>
                          <span className="opacity-60">{review.icd_codes?.length || 0} TAXONOMY NODES</span>
                        </div>
                        {review.icd_codes?.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {review.icd_codes.slice(0, 4).map((code, i) => (
                              <div key={i} className="flex items-center gap-2 bg-white border border-silver-medium px-3 py-1.5 shadow-sm group-hover:border-gold-medium transition-colors">
                                <span className="text-[10px] font-black text-gold-dark tracking-widest">{code}</span>
                                <div className="h-1 w-10 bg-silver-light overflow-hidden shadow-inner">
                                  <div className="h-full bg-gold-medium" style={{ width: `${(review.confidence_scores?.[i] || 0) * 100}%` }} />
                                </div>
                              </div>
                            ))}
                            {review.icd_codes.length > 4 && (
                              <span className="text-[9px] font-black text-silver-dark uppercase tracking-widest bg-silver-light px-3 py-1.5 border border-silver-medium">+{review.icd_codes.length - 4} MORE</span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 flex-shrink-0 w-44">
                        <Button size="sm" className="bg-gold-medium/10 text-gold-dark border border-gold-medium/30 hover:bg-gold-medium hover:text-white flex items-center justify-center gap-2 uppercase font-black tracking-widest text-[9px] h-10 transition-all rounded-none" onClick={() => handleReviewAction(review.id, 'approve')}>
                          <CheckCircle2 className="h-4 w-4" />
                          Authorize
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleReviewAction(review.id, 'reject')} className="flex items-center justify-center gap-2 uppercase font-black tracking-widest text-[9px] h-10 rounded-none">
                          <XCircle className="h-4 w-4" />
                          Reject
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setSelectedReview(review)} className="flex items-center justify-center gap-2 uppercase font-black tracking-widest text-[9px] h-10 border-2 border-silver-medium hover:border-gold-medium transition-all rounded-none">
                          <Edit3 className="h-4 w-4" />
                          Review Node
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Audit History */}
        {selectedTab === 'history' && (
          <motion.div key="history" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
            <AuditHistoryPanel />
          </motion.div>
        )}

        {/* Alerts Tab */}
        {selectedTab === 'alerts' && (
          <motion.div key="alerts" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <IcdAlertBanner reviews={reviews} />
            {alertCount === 0 && (
              <EmptyState icon={CheckCircle2} title="No Active Alerts" description="All extractions in the queue meet quality thresholds." />
            )}
            {reviews.filter(r => r.average_confidence < 0.70 || !r.icd_codes?.length).map((review, i) => (
              <div key={review.id || i} className="bg-silver-light border border-clinical-amber/20 p-5 rounded-panel flex items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold text-text-primary">{review.note?.title || 'Untitled'}</p>
                  <p className="text-[9px] font-bold text-clinical-amber uppercase tracking-widest mt-1">
                    {review.average_confidence < 0.70 ? `Low confidence: ${Math.round(review.average_confidence * 100)}%` : ''}
                    {!review.icd_codes?.length ? ' · Missing ICD codes' : ''}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setSelectedReview(review)} className="flex items-center gap-1.5 flex-shrink-0">
                  <Edit3 className="h-3.5 w-3.5" />
                  Review
                </Button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Review Modal */}
      <AnimatePresence>
        {selectedReview && (
          <ReviewModal
            review={selectedReview}
            onClose={() => setSelectedReview(null)}
            onAction={handleReviewAction}
          />
        )}
      </AnimatePresence>

      {/* Quick Chat */}
      <QuickChatContainer />
    </div>
  );
};

