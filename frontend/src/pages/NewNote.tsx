import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, ArrowLeft, AlertCircle } from 'lucide-react';
import { useNoteStore } from '../store/noteStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { motion } from 'motion/react';
import { InsightPanel } from '../components/clinical/InsightPanel';

export const NewNote = () => {
  const navigate = useNavigate();
  const { addNote, isLoading, error, clearError } = useNoteStore();
  const [title, setTitle] = useState('');
  const [patientName, setPatientName] = useState('');
  const [content, setContent] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    
    try {
      const note = await addNote(title, content, patientName || undefined);
      navigate(`/notes/${note.id}`);
    } catch (err) {
      // Error handled by store
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12">
      <div className="flex items-end gap-8 border-b border-base-800 pb-10">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="px-0 hover:bg-transparent text-base-700 hover:text-clinical-accent">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-5xl font-display font-bold tracking-tight text-ivory uppercase">Data Ingestion</h1>
          <p className="mt-3 text-[10px] font-bold tracking-[0.3em] text-clinical-accent uppercase">Clinical Sequence Input • Neural Pre-processing</p>
        </div>
      </div>

      {error && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="flex items-center gap-6 bg-clinical-rose/10 border border-clinical-rose/20 p-6 rounded-none"
        >
          <AlertCircle className="h-6 w-6 text-clinical-rose" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-clinical-rose uppercase tracking-[0.2em]">Ingestion Failure</p>
            <p className="text-[12px] text-clinical-rose/80 font-medium mt-1 uppercase">{error.message}</p>
          </div>
          <button onClick={clearError} className="text-[10px] font-bold text-clinical-rose uppercase tracking-widest hover:underline">Dismiss</button>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-8">
          <Card className="p-12 shadow-2xl panel-clinical">
            <form onSubmit={handleSubmit} className="space-y-10">
              <Input
                label="Record Title / Identifier"
                placeholder="E.G., PATIENT ASSESSMENT - CARDIOLOGY - 042"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="text-lg font-display tracking-wider"
              />

              <Input
                label="Patient Name"
                placeholder="E.G., JOHN DOE"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="text-lg font-display tracking-wider"
              />

              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <label className="text-[10px] font-bold text-base-700 uppercase tracking-[0.3em]">Clinical Narrative Input</label>
                  <div className="flex gap-2">
                    <div className="h-1 w-4 bg-clinical-accent/20 rounded-none" />
                    <div className="h-1 w-4 bg-clinical-accent/20 rounded-none" />
                    <div className="h-1 w-4 bg-clinical-accent/20 rounded-none" />
                  </div>
                </div>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="AWAITING CLINICAL NARRATIVE INPUT..."
                  className="h-80 w-full bg-base-950 border border-base-800 p-8 text-ivory placeholder:text-base-900 focus:border-clinical-accent/50 focus:outline-none transition-all duration-500 font-light text-xl leading-relaxed resize-none shadow-inner"
                  required
                />
                <div className="flex justify-between text-[9px] font-bold text-base-700 uppercase tracking-[0.25em]">
                  <span className="flex items-center gap-2">
                    <div className="h-1 w-1 rounded-full bg-base-800" />
                    Sequence Length: {content.length} Units
                  </span>
                  <span>Minimum 20 Units Recommended for Neural Accuracy</span>
                </div>
              </div>

              <div className="flex justify-end gap-8 pt-6">
                <Button variant="secondary" size="lg" type="button" onClick={() => navigate(-1)}>
                  Abort
                </Button>
                <Button 
                  type="submit" 
                  size="lg"
                  isLoading={isLoading} 
                  disabled={content.length < 10 || !title.trim()} 
                  className="gap-4 min-w-[240px]"
                >
                  <Send className="h-4 w-4" />
                  Initialize Extraction
                </Button>
              </div>
            </form>
          </Card>

          <div className="bg-clinical-accent/[0.03] border border-clinical-accent/10 p-8 rounded-none mt-8">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-2 w-2 bg-clinical-accent clinical-glow neural-activity" />
              <p className="text-[10px] font-bold tracking-[0.25em] text-clinical-accent uppercase">Protocol Advisory: Neural Optimization</p>
            </div>
            <p className="text-[12px] text-warm-gray leading-relaxed font-medium uppercase tracking-wide">
              Neural extraction accuracy is optimized when clinical narratives utilize standardized medical nomenclature. Avoid ambiguous abbreviations for higher confidence scores. The Bio-Transformer architecture requires clear semantic boundaries for optimal ICD-10 mapping.
            </p>
          </div>
        </div>

        {/* Predictive Insights Panel next to the form */}
        <InsightPanel noteContent={content} />
      </div>
    </div>
  );
};
