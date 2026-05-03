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
  RefreshCw
} from 'lucide-react';
import Chat from '../Chat';

export const EntityReviewPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentNote, fetchNote, reviewEntity, updateStatus, isLoading } = useNoteStore();
  const [showChat, setShowChat] = useState(false);

  useEffect(() => {
    if (id) fetchNote(id);
  }, [id, fetchNote]);

  const handleStatusTransition = async () => {
    if (id) {
      try {
        await updateStatus(id, 'AUDITED'); // AUDITED = Doctor Reviewed
        navigate('/doctor');
      } catch (err) {
        console.error('Failed to transition status', err);
      }
    }
  };

  if (isLoading && !currentNote) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 text-primary-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-500 font-bold uppercase tracking-widest">Loading Clinical Data...</p>
        </div>
      </div>
    );
  }

  if (!currentNote) return <div className="p-10 text-center">Note not found.</div>;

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
              <ShieldCheck className="w-6 h-6 mr-2 text-primary-600" />
              Clinical Entity Review
            </h1>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">
              Patient: {currentNote.patient_name || 'Anonymous'} • Case {currentNote.id.substring(0, 8)}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={() => setShowChat(!showChat)}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl font-bold text-sm uppercase tracking-widest transition-all ${
              showChat ? 'bg-primary-600 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <MessageCircle className="w-5 h-5" />
            <span>AI Assistant</span>
          </button>
          <button 
            onClick={handleStatusTransition}
            className="flex items-center space-x-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl font-black text-sm uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-md transform active:scale-95"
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

        {/* Right Side: Entity List / Chat */}
        <aside className="w-[450px] bg-white border-l border-slate-200 flex flex-col shadow-2xl z-10">
          {showChat ? (
            <div className="flex-1 flex flex-col">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-black text-slate-900 uppercase tracking-widest flex items-center">
                  <MessageCircle className="w-5 h-5 mr-2 text-primary-600" />
                  Clinical AI Support
                </h3>
                <button onClick={() => setShowChat(false)} className="text-slate-400 hover:text-slate-600">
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
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Extracted Entities</h3>
                <p className="text-xs text-slate-400 font-bold mt-1 uppercase tracking-widest">Validate medical correctness</p>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {currentNote.entities && currentNote.entities.length > 0 ? (
                  currentNote.entities.map((entity, idx) => (
                    <div key={idx} className="bg-slate-50 p-6 rounded-2xl border border-slate-200 group hover:border-primary-300 hover:bg-white hover:shadow-lg transition-all">
                      <div className="flex justify-between items-start mb-3">
                        <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                          entity.type === 'PROBLEM' ? 'bg-red-100 text-red-700' :
                          entity.type === 'MEDICATION' ? 'bg-blue-100 text-blue-700' :
                          'bg-indigo-100 text-indigo-700'
                        }`}>
                          {entity.type}
                        </span>
                        <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => reviewEntity(id!, idx, 'approve')}
                            className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-600 hover:text-white transition-colors"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => reviewEntity(id!, idx, 'reject')}
                            className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <h4 className="text-lg font-bold text-slate-900 mb-1">{entity.text}</h4>
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-400 font-mono">ICD: {entity.icd10Code || 'PENDING'}</span>
                        <span className="text-primary-600">Conf: {Math.round((entity.confidence || 0) * 100)}%</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-20 text-center text-slate-400 italic">
                    No entities extracted yet.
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
