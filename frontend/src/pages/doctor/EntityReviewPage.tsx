import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useNoteStore } from '../../store/noteStore';
import { 
  Check, 
  X, 
  Edit2, 
  MessageCircle,
  FileText,
  ShieldCheck,
  ArrowLeft,
  RefreshCw,
  Activity
} from 'lucide-react';
import { cn } from '../../lib/utils';
import Chat from '../Chat';

export const EntityReviewPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentNote, fetchNote, lockNote, unlockNote, reviewEntity, updateStatus, isLoading } = useNoteStore();
  const [showChat, setShowChat] = useState(false);

  const lockAcquired = React.useRef(false);
  const currentId = React.useRef<string | null>(null);

  useEffect(() => {
    if (id) {
      if (currentId.current === id && lockAcquired.current) return;
      
      const initReview = async () => {
        try {
          await fetchNote(id);
          await lockNote(id);
          lockAcquired.current = true;
          currentId.current = id;
        } catch (err) {
          console.error("Review initialization failed:", err);
          // If locking fails, the note is likely already locked
          navigate('/doctor');
        }
      };
      
      initReview();
    }

    return () => {
      // Optional: unlock on unmount if needed, but usually we want to keep it locked until transition
    };
  }, [id, fetchNote, lockNote, navigate]);

  const handleApprove = async () => {
    if (id) {
      try {
        await updateStatus(id, 'AUDIT');
        navigate('/doctor');
      } catch (err) {
        console.error('Failed to approve', err);
      }
    }
  };

  const handleReject = async () => {
    if (id) {
      try {
        await updateStatus(id, 'CREATED');
        navigate('/doctor');
      } catch (err) {
        console.error('Failed to reject', err);
      }
    }
  };

  if (isLoading && !currentNote) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 text-indigo-500 animate-spin mx-auto mb-4" />
          <p className="text-slate-400 font-bold uppercase tracking-widest">Hydrating Clinical Context...</p>
        </div>
      </div>
    );
  }

  if (!currentNote) return <div className="p-10 text-center text-white bg-[#0f172a] h-screen">Note not found.</div>;

  const intel = currentNote.clinicalIntelligence;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
        <div className="flex items-center space-x-6">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
            <ArrowLeft className="w-6 h-6 text-slate-500" />
          </button>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center">
              <ShieldCheck className="w-6 h-6 mr-2 text-indigo-600" />
              Clinical Entity Review
            </h1>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                Patient: {currentNote.patient_name || 'Anonymous'} • Case {currentNote.id.substring(0, 8)}
              </p>
              <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-black rounded-full">
                {currentNote.status}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={() => setShowChat(!showChat)}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl font-bold text-sm uppercase tracking-widest transition-all ${
              showChat ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <MessageCircle className="w-5 h-5" />
            <span>AI Assistant</span>
          </button>
          <div className="h-8 w-[1px] bg-slate-200 mx-2" />
          <button 
            onClick={handleReject}
            disabled={isLoading}
            className={`flex items-center space-x-2 px-5 py-2.5 bg-rose-50 text-rose-600 border border-rose-100 rounded-xl font-black text-sm uppercase tracking-widest hover:bg-rose-600 hover:text-white transition-all active:scale-95 ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <X className="w-5 h-5" />
            <span>Reject</span>
          </button>
          <button 
            onClick={handleApprove}
            disabled={isLoading}
            className={`flex items-center space-x-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl font-black text-sm uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-md transform active:scale-95 ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Check className="w-5 h-5" />
            <span>Approve Validation</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Side: Note Content */}
        <main className="flex-1 overflow-y-auto p-8 lg:p-12">
          <div className="max-w-4xl mx-auto space-y-10">
            <section className="bg-white p-10 rounded-[2.5rem] shadow-xl border border-slate-200 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-5">
                <FileText className="w-32 h-32 text-slate-900" />
              </div>
              <h2 className="text-sm font-black text-slate-400 uppercase tracking-[0.3em] mb-6">Clinical Narrative</h2>
              <div className="prose prose-slate prose-lg max-w-none text-slate-800 leading-relaxed font-serif whitespace-pre-wrap">
                {currentNote.content}
              </div>
            </section>

            {/* AI Insight Section */}
            {intel && (
              <section className="bg-indigo-900 text-white p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-10">
                  <Activity className="w-24 h-24" />
                </div>
                <h3 className="text-xs font-black text-indigo-300 uppercase tracking-[0.3em] mb-4">AI Clinical Insight</h3>
                <p className="text-lg font-medium leading-relaxed mb-6 italic">
                  "{intel.clinical_summary}"
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
                    <p className="text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-1">Risk Level</p>
                    <span className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-black",
                      intel.risk_level === 'HIGH' ? "bg-rose-500 text-white" : 
                      intel.risk_level === 'MODERATE' ? "bg-amber-500 text-white" : "bg-emerald-500 text-white"
                    )}>
                      {intel.risk_level}
                    </span>
                  </div>
                  <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
                    <p className="text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-1">Suggested Codes</p>
                    <div className="flex gap-2">
                      {intel.icd11_codes && intel.icd11_codes.length > 0 ? (
                        intel.icd11_codes.slice(0, 2).map((c: any, i: number) => (
                          <span key={i} className="text-xs font-mono font-bold text-white">{c.code}</span>
                        ))
                      ) : (
                        <span className="text-[10px] font-bold text-indigo-400/50 uppercase tracking-tight italic">None identified</span>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Metadata Section */}
            {currentNote.patient_metadata && (
              <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Age</p>
                  <p className="text-2xl font-black text-slate-900">{currentNote.patient_metadata.age || 'N/A'}</p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Vitals</p>
                  <p className="text-sm font-bold text-slate-900">
                    BP: {currentNote.patient_metadata.vitals?.bp || '--'} • HR: {currentNote.patient_metadata.vitals?.hr || '--'}
                  </p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Confidence</p>
                  <div className="flex items-center space-x-2">
                    <div className="h-2 flex-1 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-emerald-500" 
                        style={{ width: `${(currentNote.confidence || 0) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-black text-emerald-600">{Math.round((currentNote.confidence || 0) * 100)}%</span>
                  </div>
                </div>
              </section>
            )}
          </div>
        </main>

        {/* Right Side: Intelligence Panels */}
        <aside className="w-[450px] bg-white border-l border-slate-200 flex flex-col shadow-2xl z-10">
          {showChat ? (
            <div className="flex-1 flex flex-col">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-[#0f172a] text-white">
                <h3 className="font-black uppercase tracking-widest flex items-center">
                  <MessageCircle className="w-5 h-5 mr-2 text-indigo-400" />
                  Clinical AI Support
                </h3>
                <button onClick={() => setShowChat(false)} className="text-slate-400 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden">
                <Chat />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <div className="p-8 border-b border-slate-100">
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Structured Intelligence</h3>
                <p className="text-xs text-slate-400 font-bold mt-1 uppercase tracking-widest">Bio-Medical Analysis Results</p>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {intel ? (
                  <>
                    <IntelSection title="Diagnoses" items={intel.entities?.diagnoses} color="rose" />
                    <IntelSection title="Medications" items={intel.entities?.medications} color="blue" />
                    <IntelSection title="Symptoms" items={intel.entities?.symptoms} color="amber" />
                    <IntelSection title="Findings" items={intel.entities?.findings} color="emerald" />
                  </>
                ) : (
                  <div className="py-20 text-center text-slate-400 italic">
                    {currentNote.entities?.length ? "Processing intelligence..." : "No intelligence extracted yet."}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

const IntelSection: React.FC<{ title: string, items: any[], color: string }> = ({ title, items, color }) => {
  if (!items || items.length === 0) return null;
  
  const colorClasses: Record<string, string> = {
    rose: "bg-rose-100 text-rose-700 border-rose-200",
    blue: "bg-blue-100 text-blue-700 border-blue-200",
    amber: "bg-amber-100 text-amber-700 border-amber-200",
    emerald: "bg-emerald-100 text-emerald-700 border-emerald-200",
    indigo: "bg-indigo-100 text-indigo-700 border-indigo-200"
  };

  return (
    <div className="space-y-4">
      <h4 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em]">{title}</h4>
      <div className="space-y-2">
        {items.map((item, idx) => (
          <div key={idx} className={cn(
            "p-4 rounded-2xl border flex items-center justify-between group hover:shadow-md transition-all",
            colorClasses[color] || colorClasses.indigo
          )}>
            <span className="font-bold">{item}</span>
            <div className="flex gap-2">
               <button className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white rounded transition-all">
                 <Check size={14} />
               </button>
               <button className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white rounded transition-all">
                 <X size={14} />
               </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
