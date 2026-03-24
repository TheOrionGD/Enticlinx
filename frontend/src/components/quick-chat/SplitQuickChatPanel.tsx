import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Bot, Users, MessageSquare, GripVertical, LayoutGrid, Columns } from 'lucide-react';
import { useQuickChatStore } from '../../store/quickChatStore';
import { cn } from '../../lib/utils';
import AIChatPanel from '../chat/AIChatPanel';
import UserChatPanel from '../chat/UserChatPanel';

/**
 * SplitQuickChatPanel - Quick chat panel with split view option
 * Supports both tabbed view (default) and side-by-side split view
 * Fixed position panel at bottom-right with AI and User chat
 */
export const SplitQuickChatPanel: React.FC = () => {
  const { isOpen, activeTab, setActiveTab, close, unreadCounts } = useQuickChatStore();
  const [viewMode, setViewMode] = useState<'tabs' | 'split'>('tabs');
  const [splitWidth, setSplitWidth] = useState(50);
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
    
    setSplitWidth(Math.min(70, Math.max(30, percentage)));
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

  const tabs = [
    { 
      id: 'ai' as const, 
      label: 'AI Assistant', 
      icon: Bot,
      badge: unreadCounts.ai
    },
    { 
      id: 'user' as const, 
      label: 'Team Chat', 
      icon: Users,
      badge: unreadCounts.user
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 20 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      className={cn(
        'fixed bottom-24 right-6 z-50',
        'w-[800px] h-[550px] max-h-[calc(100vh-120px)]',
        'bg-base-900 border border-base-800',
        'shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]',
        'rounded-2xl overflow-hidden',
        'flex flex-col',
        'max-xl:w-[700px]',
        'max-lg:w-[600px]',
        'max-md:w-[calc(100vw-48px)] max-md:right-3'
      )}
    >
      {/* Header with Tabs and View Toggle */}
      <div className="flex items-center justify-between border-b border-base-800 bg-base-950/50 px-4 py-3">
        {/* Left: Tab Buttons or Split Indicator */}
        <div className="flex gap-1">
          {viewMode === 'tabs' ? (
            tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'relative flex items-center gap-2 px-4 py-2 rounded-lg',
                  'text-[11px] font-bold tracking-wider uppercase transition-all',
                  activeTab === tab.id
                    ? 'bg-gold-500/10 text-gold-500'
                    : 'text-base-600 hover:text-ivory hover:bg-base-800'
                )}
              >
                <tab.icon className="h-4 w-4" />
                <span>{tab.label}</span>
                
                {/* Unread Badge */}
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 bg-clinical-rose text-white text-[9px] font-bold rounded-full flex items-center justify-center px-1">
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </span>
                )}
              </button>
            ))
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 text-gold-500">
              <MessageSquare className="h-4 w-4" />
              <span className="text-[11px] font-bold tracking-wider uppercase">Split View</span>
            </div>
          )}
        </div>

        {/* Right: View Toggle and Close */}
        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex bg-base-800 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('tabs')}
              className={cn(
                'p-2 rounded-md transition-all',
                viewMode === 'tabs'
                  ? 'bg-gold-500/10 text-gold-500'
                  : 'text-base-600 hover:text-ivory'
              )}
              title="Tabbed View"
            >
              <Columns className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('split')}
              className={cn(
                'p-2 rounded-md transition-all',
                viewMode === 'split'
                  ? 'bg-gold-500/10 text-gold-500'
                  : 'text-base-600 hover:text-ivory'
              )}
              title="Split View"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>

          {/* Close Button */}
          <button
            onClick={close}
            className={cn(
              'flex items-center justify-center h-8 w-8 rounded-lg',
              'text-base-600 hover:text-ivory hover:bg-base-800',
              'transition-colors'
            )}
            aria-label="Close chat panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden">
        {viewMode === 'tabs' ? (
          /* Tabbed View */
          <div className="h-full">
            {activeTab === 'ai' && <AIChatPanel />}
            {activeTab === 'user' && <UserChatPanel />}
          </div>
        ) : (
          /* Split View */
          <div 
            ref={containerRef}
            className={cn(
              "h-full flex",
              isDragging && "select-none cursor-col-resize"
            )}
          >
            {/* AI Chat - Left Panel */}
            <div 
              className="h-full overflow-hidden border-r border-base-800"
              style={{ width: `${splitWidth}%` }}
            >
              <AIChatPanel />
            </div>

            {/* Divider */}
            <div
              className={cn(
                "relative flex-shrink-0 w-1.5 cursor-col-resize group",
                "bg-base-800 hover:bg-gold-500/50 transition-colors"
              )}
              onMouseDown={handleMouseDown}
            >
              <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-1 bg-gradient-to-b from-transparent via-gold-500/50 to-transparent" />
              <div className={cn(
                "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
                "w-4 h-8 bg-base-700 rounded-full flex items-center justify-center",
                "opacity-0 group-hover:opacity-100 transition-opacity",
                "border border-base-600"
              )}>
                <GripVertical className="w-2.5 h-2.5 text-gold-500" />
              </div>
            </div>

            {/* User Chat - Right Panel */}
            <div 
              className="h-full overflow-hidden"
              style={{ width: `${100 - splitWidth}%` }}
            >
              <UserChatPanel />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
