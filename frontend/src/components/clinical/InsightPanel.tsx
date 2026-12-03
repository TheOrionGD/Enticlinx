import { Brain, AlertTriangle, Info, Zap, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useEffect, useState, useRef } from 'react';
import { notesApi } from '../../api/notesApi';

interface InsightPanelProps {
  noteContent: string;
  patientName?: string;
}

export const InsightPanel = ({ noteContent, patientName }: InsightPanelProps) => {
  const [insights, setInsights] = useState<{ id: string, type: 'interaction' | 'gap' | 'suggestion', title: string, text: string }[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Only analyze if there's enough content
    if (noteContent.length < 20) {
      setInsights([]);
      return;
    }

    // Debounce API calls to prevent overwhelming the LLM
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    debounceTimer.current = setTimeout(async () => {
      setIsAnalyzing(true);
      try {
        const realInsights = await notesApi.analyzeInsights(noteContent, patientName);
        setInsights(realInsights);
      } catch (error) {
        console.error("Failed to fetch clinical insights:", error);
      } finally {
        setIsAnalyzing(false);
      }
    }, 1500); // 1.5s debounce

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [noteContent, patientName]);

  return (
    <div className="col-span-1 border border-cool-steel bg-white flex flex-col h-[calc(100vh-12rem)] sticky top-28">
      <div className="p-4 border-b border-cool-steel flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold tracking-widest text-text-primary uppercase flex items-center gap-2">
          <Brain className="h-4 w-4 text-blue-slate" />
          Predictive Insights
        </h3>
        <span className="flex h-2 w-2 relative">
          {isAnalyzing ? (
            <Loader2 className="h-3 w-3 animate-spin text-blue-slate" />
          ) : (
            <>
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-jet-black opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-jet-black"></span>
            </>
          )}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {insights.length === 0 && !isAnalyzing ? (
          <div className="flex flex-col items-center justify-center h-full text-base-600 text-center">
            <Zap className="h-8 w-8 mb-2 opacity-20" />
            <p className="text-xs uppercase tracking-widest font-bold">Waiting for input...</p>
            <p className="text-[10px] mt-2">Neural Engine is analyzing semantic context live.</p>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {insights.map((insight) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                key={insight.id}
                layout
                className={`p-4 border ${
                  insight.type === 'interaction' ? 'bg-red-600/5 border-red-600/30' :
                  insight.type === 'gap' ? 'bg-clinical-amber/5 border-clinical-amber/30' :
                  'bg-light-cyan border-cool-steel'
                }`}
              >
                <div className="flex items-start gap-3">
                  {insight.type === 'interaction' && <AlertTriangle className="h-4 w-4 mt-0.5 text-red-600 shrink-0" />}
                  {insight.type === 'gap' && <Info className="h-4 w-4 mt-0.5 text-clinical-amber shrink-0" />}
                  {insight.type === 'suggestion' && <Zap className="h-4 w-4 mt-0.5 text-blue-slate shrink-0" />}
                  <div>
                     <h4 className={`text-xs font-bold tracking-wide uppercase mb-1 ${
                        insight.type === 'interaction' ? 'text-red-600' :
                        insight.type === 'gap' ? 'text-clinical-amber' :
                        'text-blue-slate'
                     }`}>
                       {insight.title}
                     </h4>
                     <p className="text-xs leading-relaxed text-text-primary">{insight.text}</p>
                     
                     <div className="mt-3 flex gap-2">
                        <button 
                          onClick={() => setInsights(prev => prev.filter(i => i.id !== insight.id))}
                          className="bg-white border border-cool-steel text-base-400 px-3 py-1 text-[10px] font-bold uppercase tracking-widest hover:text-text-primary transition-colors"
                        >
                          Dismiss
                        </button>
                        {insight.type === 'gap' && (
                          <button className="bg-clinical-amber/10 border border-clinical-amber/50 text-clinical-amber px-3 py-1 text-[10px] font-bold uppercase tracking-widest hover:bg-clinical-amber/20 transition-colors">Add to Plan</button>
                        )}
                     </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
        
        {isAnalyzing && insights.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full space-y-4">
             <Loader2 className="h-8 w-8 animate-spin text-blue-slate/40" />
             <p className="text-[10px] font-bold tracking-widest text-blue-slate/60 uppercase animate-pulse">Analyzing Narrative...</p>
          </div>
        )}
      </div>
    </div>
  );
};
