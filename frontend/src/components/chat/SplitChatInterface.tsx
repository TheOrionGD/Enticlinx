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
      "flex flex-col bg-white shadow-2xl transition-all duration-500 ease-in-out border-l border-emerald-100 h-full",
      isExpanded ? "w-[1000px]" : "w-[450px]"
    )}>

      {/* Workspace Area */}
      <div className="flex-1 flex overflow-hidden">
        <div className="absolute inset-0 transition-all duration-500 ease-in-out">
          <AIChatPanel />
        </div>
      </div>

      {/* High-Resolution Connection Bar */}
      <div className="px-6 py-3 bg-white border-t border-emerald-100 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className={cn(
              "h-2 w-2 rounded-full",
              isAIReady ? "bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.4)]" : "bg-red-500"
            )} />
            <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">ML Engine: {isAIReady ? "Ready" : "Degraded"}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Activity className="h-3 w-3 text-emerald-600/30" />
          <span className="text-[9px] font-mono text-gray-400 lowercase italic">v1.2.4-production</span>
        </div>
      </div>
    </div>
  );
}
