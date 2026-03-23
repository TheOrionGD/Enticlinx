import { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, MessageSquare } from 'lucide-react';
import { LivePresence } from '../../components/collaboration/LivePresence';
import { NoteComments } from '../../components/collaboration/NoteComments';

export const ExtractionReview = () => {
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);

  return (
    <div className="space-y-6">
      <NoteComments isOpen={isCommentsOpen} onClose={() => setIsCommentsOpen(false)} noteId="NT-8821" />
      <div className="flex items-end justify-between border-b border-base-800 pb-4">
        <div>
          <span className="text-xs font-bold tracking-widest text-gold-500 uppercase mb-2 block">Review Mode</span>
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Note: NT-8821</h1>
            <LivePresence noteId="NT-8821" />
          </div>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setIsCommentsOpen(true)}
            className="flex items-center gap-2 border border-base-800 bg-base-950 text-gold-500 px-4 py-2 font-bold tracking-widest text-sm hover:border-gold-500 transition-colors"
          >
            <MessageSquare className="h-4 w-4" />
            Discuss
          </button>
          <button className="flex items-center gap-2 border border-clinical-rose/50 bg-clinical-rose/10 text-clinical-rose px-6 py-2 font-bold tracking-widest text-sm hover:bg-clinical-rose/20 transition-colors">
            <AlertTriangle className="h-4 w-4" />
            FLAG ISSUE
          </button>
          <button className="flex items-center gap-2 bg-clinical-teal text-base-950 px-6 py-2 font-bold tracking-widest text-sm hover:bg-opacity-90 transition-colors">
            <CheckCircle2 className="h-4 w-4" />
            APPROVE ALL
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-base-900 border border-base-800 p-6 h-[600px] overflow-y-auto">
          <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase mb-4 sticky top-0 bg-base-900 pb-2">Clinical Text</h2>
          <div className="text-ivory leading-relaxed text-sm space-y-4">
            <p>Patient comes in complaining of <span className="bg-clinical-rose/20 text-clinical-rose px-1 border-b border-clinical-rose/50 cursor-pointer">severe chest pain</span> radiating to the <span className="bg-clinical-violet/20 text-clinical-violet px-1 border-b border-clinical-violet/50 cursor-pointer">left arm</span>.</p>
            <p>History of <span className="bg-clinical-rose/20 text-clinical-rose px-1 border-b border-clinical-rose/50 cursor-pointer">hypertension</span>. Currently taking <span className="bg-clinical-slate/20 text-clinical-slate px-1 border-b border-clinical-slate/50 cursor-pointer">Lisinopril 10mg</span> daily.</p>
          </div>
        </div>

        <div className="bg-base-900 border border-base-800 p-6 h-[600px] flex flex-col">
          <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase mb-4 shrink-0">Extracted Entities</h2>
          
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {[
              { type: 'PROBLEM', text: 'severe chest pain', icd: 'R07.9', status: 'pending' },
              { type: 'ANATOMY', text: 'left arm', icd: null, status: 'approved' },
              { type: 'PROBLEM', text: 'hypertension', icd: 'I10', status: 'pending' },
              { type: 'MEDICATION', text: 'Lisinopril 10mg', icd: null, status: 'pending' }
            ].map((ent, i) => (
              <div key={i} className="border border-base-800 bg-base-950/50 p-4 relative group">
                <div className="flex justify-between items-start mb-2">
                  <span className={`text-[10px] font-bold tracking-widest uppercase px-2 py-0.5 border ${
                    ent.type === 'PROBLEM' ? 'text-clinical-rose border-clinical-rose/30' :
                    ent.type === 'ANATOMY' ? 'text-clinical-violet border-clinical-violet/30' :
                    'text-clinical-slate border-clinical-slate/30'
                  }`}>
                    {ent.type}
                  </span>
                  {ent.status === 'approved' && <CheckCircle2 className="h-4 w-4 text-clinical-teal" />}
                </div>
                <p className="text-lg font-bold text-ivory">{ent.text}</p>
                {ent.icd && (
                  <p className="text-xs font-mono text-base-400 mt-1">Suggested ICD: <span className="text-gold-500">{ent.icd}</span></p>
                )}
                
                {ent.status === 'pending' && (
                  <div className="mt-4 flex gap-2">
                    <button className="flex-1 border border-clinical-teal/50 text-clinical-teal py-1.5 text-[10px] font-bold tracking-widest uppercase hover:bg-clinical-teal/10 transition-colors flex items-center justify-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Approve
                    </button>
                    <button className="flex-1 border border-clinical-rose/50 text-clinical-rose py-1.5 text-[10px] font-bold tracking-widest uppercase hover:bg-clinical-rose/10 transition-colors flex items-center justify-center gap-1">
                      <XCircle className="h-3 w-3" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
