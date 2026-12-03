import React, { useState, useRef, useEffect, useCallback } from 'react';
import { chatApi } from '../../api';
import { ChatMessage } from '../../types';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../store/authStore';
import { useQuickChatStore } from '../../store/quickChatStore';

/**
 * AI Chat Panel - Fully functional
 * POST /api/v1/chat → Backend/services/ai_chat_service.process_chat() 
 * Invokes ML_core: HANService (vector retrieval), BioBERTService (semantic), ICDEngine (conditional)
 * Logs usage in response.usage dict → displays badges
 */
interface AIChatPanelProps {
  hideHeader?: boolean;
}

export default function AIChatPanel({ hideHeader = false }: AIChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();
  const { setAIReady } = useQuickChatStore();

  useEffect(() => {
    // Basic health check to see if AI service is responding
    const checkAI = async () => {
      try {
        await chatApi.sendMessage("healthcheck");
        setAIReady(true);
      } catch (e) {
        setAIReady(false);
      }
    };
    checkAI();
  }, [setAIReady]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    const tempInput = input;
    setInput('');
    setIsLoading(true);

    try {
      const response = await chatApi.sendMessage(tempInput);
      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: response.reply,
        timestamp: new Date().toISOString(),
        usage: response.usage,
        icd_suggestions: response.icd_suggestions,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      const errorMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'ai',
        content: 'Error connecting to AI service. Verify backend /api/v1/chat and ML_core modules.',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Aggregate used ML_core modules across all AI responses
  const usedModules = messages
    .filter((m) => m.role === 'ai' && m.usage)
    .flatMap((m) => Object.entries(m.usage!).filter(([_, used]) => used).map(([mod]) => mod));
  const uniqueModules = Array.from(new Set(usedModules));

  return (
    <div className="h-full flex flex-col bg-transparent">
      {/* Header */}
      {!hideHeader && (
        <div className="p-8 border-b border-white/10 bg-white/[0.02] backdrop-blur-xl sticky top-0 z-10">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3">
                <div className="h-2 w-2 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.8)] animate-pulse" />
                <h2 className="text-[13px] font-black tracking-[0.4em] text-white uppercase">
                  Neural Medical Assistant
                </h2>
              </div>
              <p className="text-[9px] font-black tracking-[0.2em] text-slate-400 uppercase mt-1.5 opacity-70">
                Core v2.4 // Role: {user?.role || 'Guest'} // ML-Optimized
              </p>
            </div>
            {uniqueModules.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {uniqueModules.map((mod) => (
                  <span 
                    key={mod} 
                    className="px-3 py-1 border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 text-[8px] font-black uppercase tracking-widest shadow-lg"
                    title={`ML_core module ${mod} USED`}
                  >
                    {mod.replace(/_/g, '/')}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full">
            <div className="w-20 h-20 glass-surface border border-white/10 flex items-center justify-center mb-8 shadow-2xl relative">
              <div className="absolute inset-0 bg-indigo-500/10 blur-2xl animate-pulse" />
              <span className="text-3xl relative z-10">⚕️</span>
            </div>
            <h3 className="text-[14px] font-black tracking-[0.3em] text-white uppercase mb-4">Neural Intelligence Ready</h3>
            <div className="flex flex-col items-center gap-2 opacity-50">
              <p className="text-[10px] font-black tracking-[0.1em] text-slate-400 uppercase">Vector Retrieval (HAN) // Semantic Analysis (BioBERT) // ICD-11 Engine</p>
              <p className="text-[9px] font-medium text-indigo-400 tracking-[0.2em] italic">"Detect differential diagnosis for chronic migraine"</p>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex gap-6 p-6 transition-all duration-300 group",
                message.role === 'user'
                  ? "ml-auto glass-surface border-indigo-500/30 bg-indigo-500/5 max-w-[85%]"
                  : "mr-auto glass-surface-strong border-white/10 max-w-[90%]"
              )}
            >
              {message.role === 'ai' && (
                <div className="w-10 h-10 glass-surface border border-indigo-500/50 flex items-center justify-center flex-shrink-0 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                  <span className="text-indigo-400 font-black text-[10px] uppercase tracking-tighter">AI</span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-3">
                   <span className={cn(
                    "text-[9px] font-black uppercase tracking-[0.2em]",
                    message.role === 'user' ? "text-indigo-400" : "text-slate-400"
                  )}>
                    {message.role === 'user' ? 'Clinical Input' : 'Neural Response'}
                  </span>
                  <p className="text-[8px] text-slate-500 font-mono">
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </p>
                </div>
                
                <p className="whitespace-pre-wrap leading-relaxed text-[13px] text-slate-200 font-medium tracking-wide">
                  {message.content}
                </p>
                
                {/* ICD Suggestions UI */}
                {message.icd_suggestions && message.icd_suggestions.length > 0 && (
                  <div className="mt-6 p-5 glass-surface border-indigo-500/20 bg-indigo-500/5">
                    <p className="text-[9px] font-black text-indigo-400 uppercase mb-4 tracking-[0.3em] flex items-center gap-2">
                      <span className="text-sm">🎯</span> ICD-11 Mapping Projections:
                    </p>
                    <div className="flex flex-col gap-2.5">
                      {message.icd_suggestions.map((icd, idx) => (
                        <div key={idx} className="flex items-center justify-between glass-surface border-white/5 p-3 hover:border-indigo-500/50 transition-all cursor-pointer group/item">
                          <div className="flex items-center gap-4">
                            <span className="font-mono font-black text-indigo-400 bg-indigo-500/10 px-2.5 py-1 border border-indigo-500/20 text-[10px] tracking-wider">
                              {icd.code}
                            </span>
                            <span className="text-[11px] font-bold text-slate-300 group-hover/item:text-white transition-colors uppercase tracking-tight">
                              {icd.title || icd.description}
                            </span>
                          </div>
                          <div className="text-[8px] font-black text-indigo-500/70 border border-indigo-500/20 px-2 py-0.5 uppercase tracking-widest">
                            {Math.round(icd.confidence * 100)}% Confidence
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {message.usage && Object.values(message.usage).some(Boolean) && (
                  <div className="mt-4 pt-4 border-t border-white/5 flex flex-wrap gap-2">
                    {Object.entries(message.usage).map(([mod, used]) =>
                      used ? (
                        <span
                          key={mod}
                          className="px-2 py-0.5 border border-white/10 bg-white/5 text-slate-500 text-[7px] font-black uppercase tracking-[0.2em]"
                        >
                          {mod}
                        </span>
                      ) : null
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="p-8 border-t border-white/10 bg-white/[0.01] backdrop-blur-xl">
        <div className="flex items-end gap-4">
          <div className="flex-1 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Query Neural Intelligence System..."
              className="w-full min-h-[56px] max-h-32 resize-none glass-surface border-white/10 px-6 py-4 text-[13px] font-medium text-white focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 transition-all placeholder:text-slate-600 placeholder:uppercase placeholder:text-[10px] placeholder:tracking-[0.2em] custom-scrollbar"
              disabled={isLoading}
              rows={1}
            />
            {isLoading && (
              <div className="absolute bottom-0 left-0 h-0.5 bg-indigo-500 animate-progress w-full shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
            )}
          </div>
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="h-[56px] glass-surface border-indigo-500/50 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-white font-black text-[10px] uppercase tracking-[0.3em] px-10 transition-all active:scale-95 disabled:opacity-30 disabled:grayscale"
          >
            {isLoading ? 'Processing' : 'Execute'}
          </button>
        </div>
        {isLoading && (
          <p className="text-[8px] font-black text-indigo-400/60 mt-4 text-center uppercase tracking-[0.4em] animate-pulse">
            HAN-Retrieval {" >> "} BioBERT-Scan {" >> "} ICD-Engine {" >> "} Synthesizing Response...
          </p>
        )}
      </div>
    </div>
  );
}

