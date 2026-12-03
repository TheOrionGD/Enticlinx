import React, { useEffect, useState } from 'react';
import { ShieldAlert, AlertTriangle, ArrowRight } from 'lucide-react';
import { auditApi, AuditReview } from '../../api/auditApi';
import { Spinner } from '../../components/ui/Spinner';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';

export const FlaggedCases = () => {
  const [cases, setCases] = useState<AuditReview[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCases = async () => {
      try {
        const data = await auditApi.getPendingReviews();
        setCases(data);
      } catch (error) {
        console.error('Failed to fetch pending reviews', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchCases();
  }, []);

  const getRiskLevel = (confidence: number) => {
    if (confidence < 0.5) return 'Critical';
    if (confidence < 0.8) return 'High';
    return 'Medium';
  };

  const criticalCount = cases.filter(c => getRiskLevel(c.average_confidence) === 'Critical').length;
  const highCount = cases.filter(c => getRiskLevel(c.average_confidence) === 'High').length;
  const mediumCount = cases.filter(c => getRiskLevel(c.average_confidence) === 'Medium').length;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">Flagged Cases</h1>
          <p className="text-text-secondary mt-1 font-medium">Review and resolve high-risk or low-confidence medical notes</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
         <div className="col-span-1 md:col-span-3 space-y-4">
            {isLoading ? (
               <div className="flex justify-center p-12"><Spinner /></div>
            ) : cases.length === 0 ? (
               <EmptyState 
                 icon={ShieldAlert}
                 title="No Flagged Cases"
                 description="Excellent work. There are currently no cases requiring manual review."
               />
            ) : (
              cases.map((caseItem) => {
                const riskLevel = getRiskLevel(caseItem.average_confidence);
                const isCritical = riskLevel === 'Critical';
                return (
                  <div key={caseItem.id} className="bg-white border border-cool-steel p-5 hover:border-red-600/50 transition-colors group flex items-start justify-between">
                    <div className="flex gap-6 items-start">
                      <div className={`mt-1 h-10 w-10 flex items-center justify-center shrink-0 border ${
                        isCritical ? 'bg-red-600/10 border-red-600/30 text-red-600' :
                        riskLevel === 'High' ? 'bg-clinical-amber/10 border-clinical-amber/30 text-clinical-amber' :
                        'bg-blue-slate/10 border-blue-slate/30 text-blue-slate'
                      }`}>
                        {isCritical ? <ShieldAlert className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-text-primary mb-1">Note: {(caseItem.note_id || '').substring(0, 8).toUpperCase()}</h3>
                        <p className={`text-sm font-bold mb-2 ${isCritical ? 'text-red-600' : 'text-clinical-amber'}`}>
                          {`Low Confidence Entity Extraction (${Math.round(caseItem.average_confidence * 100)}%)`}
                        </p>
                        <div className="flex gap-4 text-xs font-bold tracking-widest text-base-500 uppercase">
                          <span>Submitted by: <span className="text-text-primary">{caseItem.note.created_by}</span></span>
                          <span>•</span>
                          <span>{new Date(caseItem.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-3">
                      <span className={`px-2.5 py-1 text-[10px] font-bold tracking-widest uppercase border ${
                         isCritical ? 'text-red-600 border-red-600/50' :
                         riskLevel === 'High' ? 'text-clinical-amber border-clinical-amber/50' :
                         'text-blue-slate border-blue-slate/50'
                      }`}>
                        {riskLevel} RISK
                      </span>
                      <Link to={`/auditor/review/${caseItem.id}`} className="flex items-center gap-2 border border-cool-steel bg-light-cyan text-base-400 px-4 py-1.5 font-bold tracking-widest text-xs uppercase hover:text-blue-slate hover:border-blue-slate transition-colors">
                        Resolve <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
         </div>

         <div className="col-span-1 border border-cool-steel bg-white p-6 h-fit sticky top-28">
            <h3 className="text-sm font-bold tracking-widest text-text-primary uppercase mb-6 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-600" />
              Flag Summary
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-cool-steel">
                <span className="text-xs font-bold tracking-widest text-base-500 uppercase">Critical</span>
                <span className="text-sm font-display font-bold text-red-600">{criticalCount}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-cool-steel">
                <span className="text-xs font-bold tracking-widest text-base-500 uppercase">High</span>
                <span className="text-sm font-display font-bold text-clinical-amber">{highCount}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-cool-steel">
                <span className="text-xs font-bold tracking-widest text-base-500 uppercase">Medium</span>
                <span className="text-sm font-display font-bold text-blue-slate">{mediumCount}</span>
              </div>
            </div>
            <button className="w-full mt-6 bg-light-cyan border border-cool-steel text-text-primary px-4 py-2.5 font-bold tracking-widest text-xs uppercase hover:border-blue-slate hover:text-blue-slate transition-colors">
              Filter By Priority
            </button>
         </div>
      </div>
    </div>
  );
};

