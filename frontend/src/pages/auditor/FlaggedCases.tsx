import { ShieldAlert, AlertTriangle, ArrowRight } from 'lucide-react';

export const FlaggedCases = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Flagged Cases</h1>
          <p className="text-warm-gray mt-1 font-medium">Review and resolve high-risk or low-confidence medical notes</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
         <div className="col-span-1 md:col-span-3 space-y-4">
            {[
              { id: 'NT-8824', clinician: 'Dr. Sarah Connor', reason: 'High-Risk Medication Mis-match', riskLevel: 'Critical', date: '21 Mar, 10:45' },
              { id: 'NT-8812', clinician: 'Dr. Gregory House', reason: 'Low Confidence Entity Extraction (42%)', riskLevel: 'Medium', date: '20 Mar, 14:10' },
              { id: 'NT-8790', clinician: 'Dr. John Watson', reason: 'ICD Code Conflict', riskLevel: 'High', date: '19 Mar, 11:25' },
            ].map((caseItem, i) => (
              <div key={i} className="bg-base-900 border border-base-800 p-5 hover:border-clinical-rose/50 transition-colors group flex items-start justify-between">
                <div className="flex gap-6 items-start">
                  <div className={`mt-1 h-10 w-10 flex items-center justify-center shrink-0 border ${
                    caseItem.riskLevel === 'Critical' ? 'bg-clinical-rose/10 border-clinical-rose/30 text-clinical-rose' :
                    caseItem.riskLevel === 'High' ? 'bg-clinical-amber/10 border-clinical-amber/30 text-clinical-amber' :
                    'bg-gold-500/10 border-gold-500/30 text-gold-500'
                  }`}>
                    {caseItem.riskLevel === 'Critical' ? <ShieldAlert className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-ivory mb-1">Note: {caseItem.id}</h3>
                    <p className="text-sm text-clinical-rose font-bold mb-2">{caseItem.reason}</p>
                    <div className="flex gap-4 text-xs font-bold tracking-widest text-base-500 uppercase">
                      <span>Submitted by: <span className="text-ivory">{caseItem.clinician}</span></span>
                      <span>•</span>
                      <span>{caseItem.date}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-3">
                  <span className={`px-2.5 py-1 text-[10px] font-bold tracking-widest uppercase border ${
                     caseItem.riskLevel === 'Critical' ? 'text-clinical-rose border-clinical-rose/50' :
                     caseItem.riskLevel === 'High' ? 'text-clinical-amber border-clinical-amber/50' :
                     'text-gold-500 border-gold-500/50'
                  }`}>
                    {caseItem.riskLevel} RISK
                  </span>
                  <button className="flex items-center gap-2 border border-base-800 bg-base-950 text-base-400 px-4 py-1.5 font-bold tracking-widest text-xs uppercase hover:text-gold-500 hover:border-gold-500 transition-colors">
                    Resolve <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
         </div>

         <div className="col-span-1 border border-base-800 bg-base-900 p-6 h-fit sticky top-28">
            <h3 className="text-sm font-bold tracking-widest text-ivory uppercase mb-6 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-clinical-rose" />
              Flag Summary
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-base-800">
                <span className="text-xs font-bold tracking-widest text-base-500 uppercase">Critical</span>
                <span className="text-sm font-display font-bold text-clinical-rose">12</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-base-800">
                <span className="text-xs font-bold tracking-widest text-base-500 uppercase">High</span>
                <span className="text-sm font-display font-bold text-clinical-amber">8</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-base-800">
                <span className="text-xs font-bold tracking-widest text-base-500 uppercase">Medium</span>
                <span className="text-sm font-display font-bold text-gold-500">24</span>
              </div>
            </div>
            <button className="w-full mt-6 bg-base-950 border border-base-800 text-ivory px-4 py-2.5 font-bold tracking-widest text-xs uppercase hover:border-gold-500 hover:text-gold-500 transition-colors">
              Filter By Priority
            </button>
         </div>
      </div>
    </div>
  );
};
