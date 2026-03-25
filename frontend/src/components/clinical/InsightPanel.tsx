import { Brain, AlertTriangle, Info, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useEffect, useState } from 'react';

interface InsightPanelProps {
  noteContent: string;
}

export const InsightPanel = ({ noteContent }: InsightPanelProps) => {
  const [insights, setInsights] = useState<{ id: string, type: 'interaction' | 'gap' | 'suggestion', title: string, text: string }[]>([]);

  // Simulate predictive AI processing the note content as clinician types
  useEffect(() => {
    const text = noteContent.toLowerCase();
    const newInsights: any[] = [];

    // Interaction check
    if (text.includes('lisinopril') && text.includes('potassium')) {
      newInsights.push({
        id: 'int-1',
        type: 'interaction',
        title: 'High-Risk Interaction Detected',
        text: 'Lisinopril + Potassium supplements can cause severe hyperkalemia.'
      });
    }

    // Care Gap check
    if (text.includes('diabetes') || text.includes('diabetic')) {
      if (!text.includes('foot exam') && !text.includes('eye exam')) {
        newInsights.push({
          id: 'gap-1',
          type: 'gap',
          title: 'Care Gap Warning',
          text: 'Patient has diabetes but no annual foot/eye exam is logged in recent notes.'
        });
      }
    }

    // Generative Suggestion
    if (text.length > 50) {
      newInsights.push({
        id: 'sug-1',
        type: 'suggestion',
        title: 'Generative Synthesis',
        text: 'Based on prior history, patient likely presenting for routine follow-up on hypertension.'
      });
    }

    setInsights(newInsights);
  }, [noteContent]);

  return (
    <div className="col-span-1 border border-silver-medium bg-white flex flex-col h-full sticky top-28">
      <div className="p-4 border-b border-silver-medium flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold tracking-widest text-text-primary uppercase flex items-center gap-2">
          <Brain className="h-4 w-4 text-gold-500" />
          Predictive Insights
        </h3>
        <span className="flex h-2 w-2 relative">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold-dark opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-gold-dark"></span>
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {insights.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-base-600 text-center">
            <Zap className="h-8 w-8 mb-2 opacity-20" />
            <p className="text-xs uppercase tracking-widest font-bold">Waiting for input...</p>
            <p className="text-[10px] mt-2">Neural Engine is analyzing semantic context live.</p>
          </div>
        ) : (
          <AnimatePresence>
            {insights.map((insight) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                key={insight.id}
                className={`p-4 border ${
                  insight.type === 'interaction' ? 'bg-red-600/5 border-red-600/30' :
                  insight.type === 'gap' ? 'bg-clinical-amber/5 border-clinical-amber/30' :
                  'bg-silver-light border-silver-medium'
                }`}
              >
                <div className="flex items-start gap-3">
                  {insight.type === 'interaction' && <AlertTriangle className="h-4 w-4 mt-0.5 text-red-600 shrink-0" />}
                  {insight.type === 'gap' && <Info className="h-4 w-4 mt-0.5 text-clinical-amber shrink-0" />}
                  {insight.type === 'suggestion' && <Zap className="h-4 w-4 mt-0.5 text-gold-500 shrink-0" />}
                  <div>
                     <h4 className={`text-xs font-bold tracking-wide uppercase mb-1 ${
                        insight.type === 'interaction' ? 'text-red-600' :
                        insight.type === 'gap' ? 'text-clinical-amber' :
                        'text-gold-500'
                     }`}>
                       {insight.title}
                     </h4>
                     <p className="text-xs leading-relaxed text-text-primary">{insight.text}</p>
                     
                     <div className="mt-3 flex gap-2">
                        <button className="bg-white border border-silver-medium text-base-400 px-3 py-1 text-[10px] font-bold uppercase tracking-widest hover:text-text-primary transition-colors">Dismiss</button>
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
      </div>
    </div>
  );
};

