import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Shield, Activity } from 'lucide-react';
import { useQuickChatStore } from '../../store/quickChatStore';
import { cn } from '../../lib/utils';
import AIChatPanel from '../chat/AIChatPanel';

/**
 * QuickChatPanel - Expanded chat panel with AI assistant only
 * Fixed position panel at bottom-right with AI chat
 * UI matches SplitChatInterface with emerald clinical theme
 */
export const QuickChatPanel: React.FC = () => {
  const { isOpen, close, isAIReady } = useQuickChatStore();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          className={cn(
            'fixed bottom-24 right-6 z-50',
            'w-[400px] h-[600px] max-h-[calc(100vh-120px)]',
            'bg-white shadow-2xl border-l border-emerald-100',
            'rounded-xl overflow-hidden',
            'flex flex-col',
            'max-md:w-[calc(100vw-48px)] max-md:right-3'
          )}
        >
          {/* Header - Matches SplitChatInterface */}
          <div className="bg-emerald-900 px-4 py-3 flex items-center justify-between shadow-lg z-30">
            <div className="flex items-center gap-3">
              <div className="h-7 w-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                <Shield className="h-4 w-4 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-xs font-bold text-text-primary tracking-widest uppercase">Clinical AI Chat</h2>
                <p className="text-[8px] text-emerald-400 font-mono">Powered by Gemini Intelligence</p>
              </div>
            </div>
            <button 
              onClick={close}
              className="p-2 rounded-lg hover:bg-white/10 text-text-primary transition-colors"
              title="Close chat panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mode Selector - Matches SplitChatInterface */}
          <div className="flex border-b bg-emerald-50/50 backdrop-blur-sm z-20">
            <button
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3 text-[9px] font-bold tracking-widest uppercase transition-all border-b-2",
                "bg-white text-emerald-700 border-emerald-600 shadow-sm"
              )}
            >
              <span className="h-3 w-3 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </span>
              Clinical AI
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-hidden">
            <motion.div
              key="ai-panel"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              <AIChatPanel />
            </motion.div>
          </div>

          {/* Connection Status Bar - Matches SplitChatInterface */}
          <div className="px-4 py-2 bg-white border-t border-emerald-100 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isAIReady ? "bg-emerald-500 animate-pulse shadow-[0_0_6px_rgba(16,185,129,0.4)]" : "bg-red-500"
                )} />
                <span className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">ML Engine: {isAIReady ? "Ready" : "Degraded"}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Activity className="h-2.5 w-2.5 text-emerald-600/30" />
              <span className="text-[8px] font-mono text-gray-400 lowercase italic">v1.2.4</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
