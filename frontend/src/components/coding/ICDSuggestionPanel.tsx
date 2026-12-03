import React from 'react';
import { 
  Tag, 
  Search, 
  Info,
  CheckCircle
} from 'lucide-react';

interface ICDCode {
  code: string;
  description: string;
  confidence: number;
}

interface ICDSuggestionPanelProps {
  suggestions: ICDCode[];
  onSelect: (code: string) => void;
  selectedCode?: string;
}

export const ICDSuggestionPanel: React.FC<ICDSuggestionPanelProps> = ({ 
  suggestions, 
  onSelect, 
  selectedCode 
}) => {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
        <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center">
          <Tag className="w-5 h-5 mr-2 text-primary-600" />
          ICD-11 Registry Suggestions
        </h3>
        <div className="flex items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          <Info className="w-4 h-4 mr-1" />
          Powered by FAISS
        </div>
      </div>
      
      <div className="p-4 space-y-3">
        {suggestions.length > 0 ? (
          suggestions.map((item) => (
            <button
              key={item.code}
              onClick={() => onSelect(item.code)}
              className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                selectedCode === item.code 
                  ? 'bg-primary-600 border-primary-600 text-white shadow-lg transform scale-[1.02]' 
                  : 'bg-white border-slate-100 hover:border-primary-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest ${
                    selectedCode === item.code ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {item.code}
                  </span>
                  <span className={`text-[10px] font-bold ${
                    selectedCode === item.code ? 'text-primary-100' : 'text-slate-400'
                  }`}>
                    {Math.round(item.confidence * 100)}% Match
                  </span>
                </div>
                <p className={`text-sm font-bold leading-tight ${
                  selectedCode === item.code ? 'text-white' : 'text-slate-800'
                }`}>
                  {item.description}
                </p>
              </div>
              {selectedCode === item.code && (
                <CheckCircle className="w-6 h-6 text-white ml-4 animate-in zoom-in duration-300" />
              )}
            </button>
          ))
        ) : (
          <div className="py-10 text-center text-slate-400 italic text-sm">
            No suggestions found for this entity.
          </div>
        )}
      </div>
      
      <div className="p-6 bg-slate-50 border-t border-slate-100">
        <div className="relative">
          <Search className="w-5 h-5 absolute left-4 top-3.5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search Registry Manually..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all shadow-inner"
          />
        </div>
      </div>
    </div>
  );
};
