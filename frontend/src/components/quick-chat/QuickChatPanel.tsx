import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bot, Users } from 'lucide-react';
import { useQuickChatStore } from '../../store/quickChatStore';
import { cn } from '../../lib/utils';
import AIChatPanel from '../chat/AIChatPanel';
import UserChatPanel from '../chat/UserChatPanel';

/**
 * QuickChatPanel - Expanded chat panel with tab navigation
 * Fixed position panel at bottom-right with AI and User chat tabs
 */
export const QuickChatPanel: React.FC = () => {
  const { isOpen, activeTab, setActiveTab, close, unreadCounts } = useQuickChatStore();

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
            'bg-base-900 border border-base-800',
            'shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]',
            'rounded-2xl overflow-hidden',
            'flex flex-col',
            'max-md:w-[calc(100vw-48px)] max-md:right-3'
          )}
        >
          {/* Header with Tabs */}
          <div className="flex items-center justify-between border-b border-base-800 bg-base-950/50 px-4 py-3">
            {/* Tab Buttons */}
            <div className="flex gap-1">
              {tabs.map((tab) => (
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
              ))}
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

          {/* Tab Content */}
          <div className="flex-1 overflow-hidden">
            <AnimatePresence mode="wait">
              {activeTab === 'ai' && (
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
              )}
              {activeTab === 'user' && (
                <motion.div
                  key="user-panel"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.15 }}
                  className="h-full"
                >
                  <UserChatPanel />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
