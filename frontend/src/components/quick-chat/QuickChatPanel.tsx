import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Shield, Activity, Bot } from 'lucide-react';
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
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className={cn(
            'fixed bottom-24 right-12 z-50',
            'w-[450px] h-[700px] max-h-[calc(100vh-160px)]',
            'glass-surface-strong border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)]',
            'flex flex-col overflow-hidden',
            'max-md:w-[calc(100vw-48px)] max-md:right-6'
          )}
        >
          {/* Scanline Effect */}
          <div className="scanline opacity-10" />

          {/* Header */}
          <div className="px-8 py-5 flex items-center justify-between border-b border-white/10 bg-white/5 backdrop-blur-xl relative z-10">
            <div className="flex items-center gap-4">
              <div className="h-2 w-2 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.8)] animate-pulse" />
              <div>
                <h2 className="text-[11px] font-black text-white tracking-[0.4em] uppercase">Clinical AI Portal</h2>
                <p className="text-[8px] text-slate-500 font-mono tracking-[0.2em] uppercase mt-0.5">Neural Link Established</p>
              </div>
            </div>
            <button 
              onClick={close}
              className="p-2 border border-white/5 hover:border-indigo-500/50 hover:bg-indigo-500/10 text-slate-400 hover:text-white transition-all group"
              title="Terminate Portal"
            >
              <X className="h-4 w-4 group-hover:rotate-90 transition-transform duration-300" />
            </button>
          </div>

          {/* Mode Selector */}
          <div className="flex border-b border-white/5 bg-white/[0.02] backdrop-blur-md z-10">
            <button
              className={cn(
                "flex-1 flex items-center justify-center gap-3 py-4 text-[9px] font-black tracking-[0.3em] uppercase transition-all border-b-2",
                "bg-indigo-500/5 text-white border-indigo-500 shadow-[inset_0_0_20px_rgba(99,102,241,0.1)]"
              )}
            >
              <Bot className="h-3.5 w-3.5 text-indigo-400" />
              Neural Assistant
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-hidden relative">
            <motion.div
              key="ai-panel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="h-full"
            >
              <AIChatPanel hideHeader={true} />
            </motion.div>
          </div>

          {/* Connection Status Bar */}
          <div className="px-8 py-4 bg-white/[0.02] border-t border-white/5 flex items-center justify-between backdrop-blur-xl">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2.5">
                <div className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isAIReady ? "bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
                )} />
                <span className="text-[8px] font-black text-slate-500 uppercase tracking-[0.2em]">Core: {isAIReady ? "Ready" : "Offline"}</span>
              </div>
            </div>
            <div className="flex items-center gap-3 opacity-40">
              <Activity className="h-3 w-3 text-indigo-400" />
              <span className="text-[8px] font-mono text-slate-600 lowercase italic tracking-tight">v2.4.0</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
;
