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
    <div className="space-y-2">
      {lowConfidence.length > 0 && (
        <div className="flex items-center gap-3 bg-clinical-amber/5 border border-clinical-amber/20 px-5 py-3 rounded-none">
          <AlertTriangle className="h-4 w-4 text-clinical-amber flex-shrink-0" />
          <p className="text-[10px] font-bold text-clinical-amber uppercase tracking-widest">
            {lowConfidence.length} review{lowConfidence.length > 1 ? 's' : ''} with low AI confidence (&lt;70%) — manual verification required
          </p>
        </div>
      )}
      {missingCodes.length > 0 && (
        <div className="flex items-center gap-3 bg-clinical-rose/5 border border-clinical-rose/20 px-5 py-3 rounded-none">
          <AlertCircle className="h-4 w-4 text-clinical-rose flex-shrink-0" />
          <p className="text-[10px] font-bold text-clinical-rose uppercase tracking-widest">
            {missingCodes.length} extraction{missingCodes.length > 1 ? 's' : ''} with missing ICD codes — codes must be assigned before approval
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
        className="bg-base-900 border border-base-800 rounded-panel w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-base-800 flex-shrink-0">
          <div>
            <h2 className="text-lg font-display font-bold text-ivory uppercase tracking-wide">
              {review.note?.title || 'Clinical Note Review'}
            </h2>
            <div className="flex items-center gap-4 mt-1">
              <span className="text-[9px] font-bold text-base-600 uppercase tracking-widest">
                Confidence: {Math.round(review.average_confidence * 100)}%
              </span>
              <span className="text-[9px] font-bold text-base-600 uppercase tracking-widest">
                {new Date(review.created_at).toLocaleString()}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-base-700 hover:text-ivory transition-colors p-1">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-base-800">
          {/* Left: Note content */}
          <div className="p-6">
            <h3 className="text-[10px] font-bold text-base-600 uppercase tracking-[0.2em] mb-4">Clinical Note Content</h3>
            <div className="bg-base-950 border border-base-800 p-4 rounded-none text-sm text-warm-gray leading-relaxed max-h-72 overflow-y-auto">
              {review.note?.content || 'No content available.'}
            </div>
            {review.entities && review.entities.length > 0 && (
              <div className="mt-4">
                <h4 className="text-[9px] font-bold text-base-700 uppercase tracking-[0.2em] mb-3">Extracted Entities</h4>
                <div className="flex flex-wrap gap-2">
                  {review.entities.slice(0, 12).map((entity: any, i: number) => (
                    <span key={i} className="text-[10px] font-bold px-2 py-1 bg-base-800 border border-base-700 text-warm-gray rounded-none">
                      {entity.text} <span className="text-base-600">({entity.type})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: ICD code editor */}
          <div className="p-6">
            <h3 className="text-[10px] font-bold text-base-600 uppercase tracking-[0.2em] mb-4">ICD Codes — Edit to Correct</h3>
            {codes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 border border-dashed border-base-800 rounded-none">
                <AlertCircle className="h-6 w-6 text-clinical-rose mb-2" />
                <p className="text-[10px] font-bold text-clinical-rose uppercase tracking-widest">No ICD codes extracted</p>
              </div>
            ) : (
              <div className="space-y-2">
                {codes.map((code, idx) => (
                  <div key={idx} className="flex items-center gap-3 bg-base-950 border border-base-800 px-4 py-3 rounded-none">
                    <div className="flex-1">
                      {editingIdx === idx ? (
                        <input
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          className="w-full bg-transparent border-b border-clinical-accent/50 text-ivory text-sm font-bold focus:outline-none pb-0.5"
                          autoFocus
                          onKeyDown={e => e.key === 'Enter' && handleSaveCode(idx)}
                        />
                      ) : (
                        <span className="text-sm font-bold text-clinical-amber tracking-wider">{code}</span>
                      )}
                    </div>
                    {/* Confidence bar */}
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 bg-base-800 overflow-hidden">
                        <div
                          className="h-full bg-clinical-amber/50"
                          style={{ width: `${(review.confidence_scores?.[idx] || 0) * 100}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-bold text-base-600">
                        {Math.round((review.confidence_scores?.[idx] || 0) * 100)}%
                      </span>
                    </div>
                    {editingIdx === idx ? (
                      <>
                        <button onClick={() => handleSaveCode(idx)} className="text-clinical-teal hover:text-clinical-teal/80 transition-colors">
                          <Check className="h-4 w-4" />
                        </button>
                        <button onClick={() => setEditingIdx(null)} className="text-clinical-rose hover:text-clinical-rose/80 transition-colors">
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <button onClick={() => { setEditingIdx(idx); setEditValue(code); }} className="text-base-700 hover:text-clinical-accent transition-colors">
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex gap-3 justify-end p-6 border-t border-base-800 bg-base-950 flex-shrink-0">
          <Button variant="outline" onClick={onClose} disabled={!!loading}>Cancel</Button>
          {codes.some((code, i) => code !== (review.icd_codes || [])[i]) && (
            <Button
              variant="secondary"
              onClick={() => handleAction('edit')}
              isLoading={loading === 'edit'}
            >
              <Edit3 className="h-3.5 w-3.5 mr-2" />
              Save Edits
            </Button>
          )}
          <Button
            variant="danger"
            onClick={() => handleAction('reject')}
            isLoading={loading === 'reject'}
          >
            <XCircle className="h-3.5 w-3.5 mr-2" />
            Reject
          </Button>
          <Button
            onClick={() => handleAction('approve')}
            isLoading={loading === 'approve'}
            className="bg-clinical-teal hover:bg-clinical-teal/90"
          >
            <CheckCircle2 className="h-3.5 w-3.5 mr-2" />
            Approve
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
    { label: 'Approved', value: stats.approved, icon: CheckCircle2, color: 'text-clinical-teal' },
    { label: 'Rejected', value: stats.rejected, icon: XCircle, color: 'text-clinical-rose' },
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
          ? <><Wifi className="h-3 w-3 text-clinical-teal" /><span className="text-[9px] font-bold text-clinical-teal uppercase tracking-widest">Live</span></>
          : <><WifiOff className="h-3 w-3 text-base-700" /><span className="text-[9px] font-bold text-base-700 uppercase tracking-widest">Offline</span></>}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
            className="bg-base-900 border border-base-800 p-5 rounded-panel"
          >
            <div className="flex items-start justify-between">
              <p className="text-[9px] font-bold tracking-[0.25em] text-warm-gray uppercase">{card.label}</p>
              <div className={cn('p-1.5 bg-base-950 border border-base-800', card.color)}>
                <card.icon className="h-4 w-4" />
              </div>
            </div>
            <p className="text-3xl font-display font-bold text-ivory mt-3">{card.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-base-800 gap-6">
        {[
          { key: 'queue' as const, label: 'Review Queue' },
          { key: 'history' as const, label: 'Audit History' },
          { key: 'alerts' as const, label: `Alerts${alertCount > 0 ? ` (${alertCount})` : ''}` },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setSelectedTab(tab.key)}
            className={cn(
              'pb-4 text-[10px] font-bold tracking-[0.15em] uppercase transition-colors border-b-2',
              selectedTab === tab.key
                ? 'border-clinical-amber text-clinical-amber'
                : 'border-transparent text-warm-gray hover:text-ivory'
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
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-base-700" />
                <input
                  type="text"
                  placeholder="Search by note title..."
                  value={reviewSearch}
                  onChange={e => setReviewSearch(e.target.value)}
                  className="w-full bg-base-950 border border-base-800 pl-9 pr-4 py-2.5 text-[11px] font-medium text-ivory placeholder:text-base-700 focus:border-clinical-accent/50 focus:outline-none transition-all"
                />
              </div>
              <button
                onClick={fetchPendingReviews}
                className="flex items-center gap-2 border border-base-800 bg-base-900 px-4 py-2.5 text-[10px] font-bold text-base-600 hover:text-ivory transition-colors uppercase tracking-widest"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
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
                      'group bg-base-950 border rounded-panel p-5 hover:bg-base-900 transition-all',
                      review.average_confidence < 0.70 ? 'border-clinical-amber/30' : 'border-base-800'
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-bold text-ivory truncate">{review.note?.title || 'Untitled Note'}</h3>
                          {review.average_confidence < 0.70 && (
                            <span className="flex items-center gap-1 text-[9px] font-bold text-clinical-amber uppercase tracking-widest flex-shrink-0">
                              <AlertTriangle className="h-3 w-3" />
                              Low Confidence
                            </span>
                          )}
                          {(!review.icd_codes || review.icd_codes.length === 0) && (
                            <span className="flex items-center gap-1 text-[9px] font-bold text-clinical-rose uppercase tracking-widest flex-shrink-0">
                              <AlertCircle className="h-3 w-3" />
                              No Codes
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-[9px] font-bold text-base-600 uppercase tracking-wider mb-3">
                          <span>Avg. Conf: {Math.round(review.average_confidence * 100)}%</span>
                          <span>{new Date(review.created_at).toLocaleDateString()}</span>
                          <span>{review.icd_codes?.length || 0} ICD codes</span>
                        </div>
                        {review.icd_codes?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {review.icd_codes.slice(0, 4).map((code, i) => (
                              <div key={i} className="flex items-center gap-1.5 bg-base-900 border border-base-800 px-2 py-1 rounded-none">
                                <span className="text-[10px] font-bold text-clinical-amber">{code}</span>
                                <div className="h-1.5 w-8 bg-base-800 overflow-hidden">
                                  <div className="h-full bg-clinical-amber/40" style={{ width: `${(review.confidence_scores?.[i] || 0) * 100}%` }} />
                                </div>
                              </div>
                            ))}
                            {review.icd_codes.length > 4 && (
                              <span className="text-[9px] font-bold text-base-700 uppercase">+{review.icd_codes.length - 4} more</span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 flex-shrink-0">
                        <Button size="sm" className="bg-clinical-teal hover:bg-clinical-teal/90 text-ivory flex items-center gap-1.5" onClick={() => handleReviewAction(review.id, 'approve')}>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleReviewAction(review.id, 'reject')} className="flex items-center gap-1.5">
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setSelectedReview(review)} className="flex items-center gap-1.5">
                          <Edit3 className="h-3.5 w-3.5" />
                          Review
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
              <div key={review.id || i} className="bg-base-950 border border-clinical-amber/20 p-5 rounded-panel flex items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold text-ivory">{review.note?.title || 'Untitled'}</p>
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
