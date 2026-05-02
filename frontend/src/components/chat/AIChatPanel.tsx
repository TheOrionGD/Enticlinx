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
export default function AIChatPanel() {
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
    <div className="h-full flex flex-col bg-gradient-to-b from-blue-50 via-indigo-50 to-blue-50">
      {/* Header */}
      <div className="p-6 border-b bg-white shadow-sm sticky top-0 z-10 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              🤖 AI Medical Assistant
            </h2>
            <p className="text-sm text-gray-600 mt-1">Role: {user?.role || 'Guest'} | Backend AI chat fully wired to ML_core</p>
          </div>
          {uniqueModules.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {uniqueModules.map((mod) => (
                <span 
                  key={mod} 
                  className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full font-mono font-medium shadow"
                  title={`ML_core module ${mod} USED`}
                >
                  {mod.replace(/_/g, '/').toUpperCase()}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-thin scrollbar-thumb-blue-300 scrollbar-track-blue-100">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <div className="w-24 h-24 bg-blue-100 rounded-3xl flex items-center justify-center mb-6 shadow-xl">
              <span className="text-4xl">⚕️</span>
            </div>
            <h3 className="text-xl font-semibold mb-3 text-gray-800">Medical AI Ready</h3>
            <p className="text-lg mb-2">Powered by HAN vector retrieval, BioBERT semantic analysis, ICD mapping</p>
            <p className="text-sm opacity-75">Try: "headache with nausea differential diagnosis"</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex gap-4 p-5 rounded-3xl shadow-lg max-w-3xl transition-all duration-200 hover:shadow-xl",
                message.role === 'user'
                  ? "ml-auto bg-gradient-to-br from-blue-500 to-blue-600 text-white border-none shadow-2xl"
                  : "mr-auto bg-white border border-blue-100/50 backdrop-blur-sm"
              )}
            >
              {message.role === 'ai' && (
                <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg">
                  <span className="text-white font-bold text-sm">AI</span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="whitespace-pre-wrap leading-relaxed text-base">{message.content}</p>
                
                {/* ICD Suggestions UI */}
                {message.icd_suggestions && message.icd_suggestions.length > 0 && (
                  <div className="mt-4 p-4 bg-blue-50/50 rounded-2xl border border-blue-200/50">
                    <p className="text-xs font-bold text-blue-800 uppercase mb-2 tracking-widest flex items-center gap-2">
                      <span className="text-sm">🎯</span> Suggested ICD-11 Mappings:
                    </p>
                    <div className="flex flex-col gap-2">
                      {message.icd_suggestions.map((icd, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-white p-2 rounded-xl border border-blue-100 shadow-sm hover:border-blue-300 transition-colors cursor-pointer group">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded-lg text-sm">
                              {icd.code}
                            </span>
                            <span className="text-sm font-medium text-gray-700 group-hover:text-blue-700 transition-colors">
                              {icd.title || icd.description}
                            </span>
                          </div>
                          <div className="text-[10px] font-bold text-blue-400 bg-blue-50/50 px-2 py-0.5 rounded-full uppercase tracking-tighter">
                            {Math.round(icd.confidence * 100)}% Match
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {message.usage && Object.values(message.usage).some(Boolean) && (
                  <div className="mt-3 p-3 bg-indigo-50/30 rounded-2xl border border-indigo-100/50">
                    <p className="text-[10px] font-bold text-indigo-400 uppercase mb-1 tracking-widest">Pipeline:</p>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(message.usage).map(([mod, used]) =>
                        used ? (
                          <span
                            key={mod}
                            className="px-2 py-1 bg-white text-indigo-600 text-[10px] rounded-lg font-mono border border-indigo-100 shadow-sm"
                          >
                            {mod.toUpperCase()}
                          </span>
                        ) : null
                      )}
                    </div>
                  </div>
                )}
                <p className="text-[10px] text-gray-400 mt-3 font-mono">
                  {new Date(message.timestamp).toLocaleString()}
                </p>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="p-6 border-t bg-white shadow-2xl">
        <div className="flex items-end gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Ask AI about symptoms, diagnoses, ICD codes, medical findings... (Enter to send)"
            className="flex-1 min-h-[48px] max-h-24 resize-none border border-gray-300 rounded-2xl px-5 py-4 text-base focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm placeholder-gray-500"
            disabled={isLoading}
            rows={1}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold px-8 py-4 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed min-h-[48px] flex-shrink-0"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                AI...
              </span>
            ) : (
              'Send'
            )}
          </button>
        </div>
        {isLoading && (
          <p className="text-xs text-blue-600 mt-3 text-center font-mono tracking-wide animate-pulse">
            Backend calling HANService → BioBERTService → response with ML_core usage report...
          </p>
        )}
      </div>
    </div>
  );
}

