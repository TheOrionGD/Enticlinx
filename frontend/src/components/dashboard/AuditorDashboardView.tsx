import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, AlertCircle, CheckCircle2, XCircle, FileText, Activity, ChevronRight } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { EmptyState } from '../ui/EmptyState';
import { motion, AnimatePresence } from 'motion/react';
import { useAuditStore } from '../../store/auditStore';  // Will create later
import type { AuditReview, AuditorStats } from '../../types/api.types';



interface AuditorDashboardViewProps {
  stats: AuditorStats;
}

export const AuditorDashboardView = ({ stats }: AuditorDashboardViewProps) => {
  const [selectedReview, setSelectedReview] = useState<any | null>(null);
  const { reviews, isLoading, error, fetchPendingReviews, performReview } = useAuditStore();
  const [selectedTab, setSelectedTab] = useState<'queue' | 'history'>('queue');

  useEffect(() => {
    fetchPendingReviews();
  }, []);

  const handleReviewAction = async (reviewId: string, action: 'approve' | 'reject' | 'edit', corrections?: Record<string, string>) => {
    await performReview(reviewId, action, corrections);
    fetchPendingReviews();  // Refresh
  };

  if (error) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Audit System Error"
        description="Unable to load review queue."
        action={<Button onClick={() => fetchPendingReviews()}>Retry</Button>}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Auditor KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-base-900 border border-base-800 p-6 rounded-panel">
          <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2 flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Pending Reviews
          </p>
          <p className="text-3xl font-display font-bold text-clinical-amber">{stats.pending_reviews}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-base-900 border border-base-800 p-6 rounded-panel">
          <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2">Approved</p>
          <p className="text-3xl font-display font-bold text-clinical-teal">{stats.approved}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-base-900 border border-base-800 p-6 rounded-panel">
          <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2">Rejected</p>
          <p className="text-3xl font-display font-bold text-clinical-rose">{stats.rejected}</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-base-900 border border-base-800 p-6 rounded-panel">
          <p className="text-[10px] font-bold tracking-widest text-warm-gray uppercase mb-2">Edited</p>
          <p className="text-3xl font-display font-bold text-clinical-violet">{stats.edited}</p>
        </motion.div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-base-800">
        <button 
          className={`pb-4 px-1 border-b-2 font-bold text-sm tracking-wide uppercase ${
            selectedTab === 'queue' 
              ? 'border-clinical-amber text-clinical-amber' 
              : 'text-warm-gray hover:text-ivory border-transparent'
          }`}
          onClick={() => setSelectedTab('queue')}
        >
          Review Queue
        </button>
        <button 
          className={`pb-4 px-1 ml-8 border-b-2 font-bold text-sm tracking-wide uppercase ${
            selectedTab === 'history' 
              ? 'border-gold-500 text-gold-500' 
              : 'text-warm-gray hover:text-ivory border-transparent'
          }`}
          onClick={() => setSelectedTab('history')}
        >
          Audit History
        </button>
      </div>

      <AnimatePresence mode="wait">
        {selectedTab === 'queue' && (
          <motion.div
            key="queue"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="space-y-6"
          >
            {isLoading ? (
              <div className="flex items-center justify-center p-20">
                <Spinner />
              </div>
            ) : reviews.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No Pending Reviews"
                description="All extractions have been processed."
              />
            ) : (
              <div className="space-y-2">
                {reviews.map((review, index) => (
                  <motion.div
                    key={review.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="group bg-base-950 border border-base-800 rounded-panel p-6 hover:bg-base-900 transition-all"
                  >
                    <div className="flex items-start justify-between gap-6">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="flex h-10 w-10 items-center justify-center bg-base-900 border border-amber-500/20 text-amber-400">
                            <AlertCircle className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-lg text-ivory truncate">{review.note?.title || 'Untitled'}</h3>
                            <div className="flex items-center gap-4 mt-1 text-xs font-bold text-base-600 uppercase tracking-wider">
                              <span>Conf: {Math.round(review.average_confidence * 100)}%</span>
 <Badge variant="pending">Pending Review</Badge>
                              <span>{new Date(review.created_at).toLocaleDateString()}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-xs text-warm-gray mb-4 line-clamp-2">
                          {review.note?.content}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="font-bold text-base-600">ICD Codes:</span>
                            <div className="mt-1 space-y-1">
                              {review.icd_codes.slice(0, 3).map((code, i) => (
                                <div key={i} className="flex items-center gap-2 text-clinical-amber/80">
                                  {code}
                                  <div className="ml-auto flex items-center gap-1">
                                    <div className="h-1.5 w-12 bg-base-800 rounded-full overflow-hidden">
                                      <div className="h-full bg-clinical-amber/40 rounded-full" style={{ width: `${review.confidence_scores[i] * 100}%` }} />
                                    </div>
                                    <span className="text-[10px] font-bold">{Math.round(review.confidence_scores[i] * 100)}%</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 ml-4">
                        <Button 
                          size="sm" 
                          variant="secondary" 
                          className="bg-green-500 hover:bg-green-600 text-white flex items-center gap-2"
                          onClick={() => handleReviewAction(review.id!, 'approve')}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Approve
                        </Button>
                        <Button 
                          size="sm" 
                          variant="danger"
                          onClick={() => handleReviewAction(review.id!, 'reject')}
                          className="flex items-center gap-2"
                        >
                          <XCircle className="h-4 w-4" />
                          Reject
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => setSelectedReview(review)}
                          className="flex items-center gap-2"
                        >
                          <Activity className="h-4 w-4" />
                          Edit/View
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {selectedTab === 'history' && (
          <motion.div
            key="history"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
          >
            {/* History table - implement with store */}
            <div className="bg-base-900 border border-base-800 rounded-panel p-8">
              <h3 className="text-lg font-bold text-ivory mb-6 flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Recent Audit Activity
              </h3>
              <EmptyState 
                icon={Activity}
                title="Audit History"
                description="Your recent review activity will appear here."
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Review Modal */}
      <AnimatePresence>
        {selectedReview && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedReview(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-base-900 border border-base-800 rounded-xl max-w-4xl max-h-[90vh] w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 border-b border-base-800">
                <h2 className="text-2xl font-display font-bold text-ivory">
                  Review Extraction: {selectedReview.note?.title}
                </h2>
                <div className="flex items-center gap-4 mt-3 text-sm text-base-500">
                  <Badge>Confidence: {Math.round(selectedReview.average_confidence * 100)}%</Badge>
                  <span>Created: {new Date(selectedReview.created_at).toLocaleString()}</span>
                </div>
              </div>
              {/* Detailed review form with ICD editing - implement full form */}
              <div className="p-8 max-h-96 overflow-y-auto">
                <div>Full note content and ICD editing interface here...</div>
              </div>
              <div className="p-8 border-t border-base-800 bg-base-950 flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setSelectedReview(null)}>
                  Cancel
                </Button>
                <Button onClick={() => {
                  handleReviewAction(selectedReview.id!, 'edit');
                  setSelectedReview(null);
                }}>
                  Save Edits
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
