import React, { useState, useRef } from 'react';
import { Bot, Terminal, Maximize2, Minimize2, Activity, Shield } from 'lucide-react';
import AIChatPanel from './AIChatPanel';
import { cn } from '../../lib/utils';
import { useQuickChatStore } from '../../store/quickChatStore';

/**
 * ChatInterface - AI-powered clinical intelligence chat
 * Provides conversational AI assistance for clinicians
 */
export default function ChatInterface() {
  const { 
    isAIReady 
  } = useQuickChatStore();

  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={cn(
      "flex flex-col glass-surface-strong transition-all duration-500 ease-in-out border-l border-white/10 h-full relative overflow-hidden",
      isExpanded ? "w-[1000px]" : "w-[450px]"
    )}>
      {/* Scanline effect for high-tech feel */}
      <div className="scanline opacity-20" />

      {/* Workspace Area */}
      <div className="flex-1 flex overflow-hidden relative">
        <AIChatPanel hideHeader={true} />
      </div>

      {/* High-Resolution Connection Bar */}
      <div className="px-8 py-4 bg-white/[0.02] border-t border-white/10 flex items-center justify-between backdrop-blur-xl">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className={cn(
              "h-1.5 w-1.5 rounded-full",
              isAIReady ? "bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
            )} />
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Neural Core: {isAIReady ? "Synchronized" : "Connection Lost"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2.5">
            <Activity className="h-3 w-3 text-indigo-400 opacity-50" />
            <span className="text-[9px] font-mono text-slate-500 lowercase italic tracking-tight">v2.4.0-clinical</span>
          </div>
        </div>
      </div>
    </div>
  );
}

