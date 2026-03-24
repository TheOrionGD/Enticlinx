import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion } from 'motion/react';
import { Bot, Users, MessageSquare, Sparkles, Zap, GripVertical } from 'lucide-react';
import AIChatPanel from './AIChatPanel';
import UserChatPanel from './UserChatPanel';
import { cn } from '../../lib/utils';

/**
 * SplitChatInterface - Professional split-panel chat interface
 * Left Panel: AI Medical Assistant (Blue theme)
 * Right Panel: Real-time User Chat (Emerald theme)
 * Features:
 * - Draggable divider for flexible panel sizing
 * - Unified header with system branding
 * - Consistent visual styling
 * - Responsive layout (stacked on mobile)
 */
export default function SplitChatInterface() {
  const [leftWidth, setLeftWidth] = useState(50); // percentage
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !containerRef.current) return;
    
    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = (x / rect.width) * 100;
    
    // Clamp between 25% and 75%
    setLeftWidth(Math.min(75, Math.max(25, percentage)));
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-50">

      {/* Split Panels Container */}
      <div 
        ref={containerRef}
        className={cn(
          "flex-1 flex overflow-hidden",
          isDragging && "select-none cursor-col-resize"
        )}
      >
        {/* Left Panel: AI Chat */}
        <div 
          className="h-full overflow-hidden border-r border-gray-200/50"
          style={{ width: `${leftWidth}%` }}
        >
          <AIChatPanel />
        </div>

        {/* Draggable Divider */}
        <div
          className={cn(
            "relative flex-shrink-0 w-2 group",
            "bg-gradient-to-r from-transparent via-gray-300 to-transparent",
            "hover:via-blue-400 transition-colors duration-200"
          )}
        >
          {/* Drag Handle */}
          <div
            onMouseDown={handleMouseDown}
            className={cn(
              "absolute inset-y-0 -left-1 -right-1 cursor-col-resize",
              "flex items-center justify-center"
            )}
          >
            <div className={cn(
              "w-6 h-12 rounded-full flex items-center justify-center",
              "bg-white border-2 border-gray-200 shadow-lg",
              "transition-all duration-200",
              "group-hover:bg-blue-50 group-hover:border-blue-300 group-hover:shadow-xl",
              isDragging && "bg-blue-50 border-blue-400 shadow-xl scale-110"
            )}>
              <GripVertical className={cn(
                "w-4 h-4 text-gray-400",
                "transition-colors duration-200",
                "group-hover:text-blue-500",
                isDragging && "text-blue-500"
              )} />
            </div>
          </div>
          
          {/* Center Line Indicator */}
          <div className="absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-gray-300 to-transparent" />
        </div>

        {/* Right Panel: User Chat */}
        <div 
          className="h-full overflow-hidden"
          style={{ width: `${100 - leftWidth}%` }}
        >
          <UserChatPanel />
        </div>
      </div>

      {/* Footer Status Bar */}
      <div className="flex-shrink-0 bg-white/90 backdrop-blur-sm border-t border-gray-200 px-6 py-2">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
              Backend: ML Core Connected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
              WebSocket: Real-time Active
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono">
            <span>Drag divider to resize panels</span>
            <span className="text-gray-300">|</span>
            <span>AI: {leftWidth.toFixed(0)}% | Team: {(100 - leftWidth).toFixed(0)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
