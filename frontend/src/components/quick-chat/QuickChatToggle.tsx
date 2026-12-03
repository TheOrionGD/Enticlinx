import React from 'react';
import { motion } from 'motion/react';
import { MessageSquare, Shield } from 'lucide-react';
import { useQuickChatStore } from '../../store/quickChatStore';
import { cn } from '../../lib/utils';

/**
 * QuickChatToggle - Floating toggle button for Quick Chat
 * Fixed position at bottom-right corner
 * Uses emerald clinical theme to match SplitChatInterface
 */
export const QuickChatToggle: React.FC = () => {
  const { toggle, unreadCounts } = useQuickChatStore();
  const totalUnread = unreadCounts.ai;

  return (
    <motion.button
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      whileHover={{ scale: 1.1, rotate: 5 }}
      whileTap={{ scale: 0.9 }}
      onClick={toggle}
      className={cn(
        'fixed bottom-8 right-8 z-50 w-14 h-14 rounded-xl',
        'bg-emerald-900 border-2 border-emerald-700',
        'shadow-[0_8px_30px_-6px_rgba(6,78,59,0.6)]',
        'flex items-center justify-center',
        'transition-all duration-300',
        'hover:bg-emerald-800 group',
        'focus:outline-none focus:ring-4 focus:ring-emerald-500/30'
      )}
      aria-label="Toggle Clinical AI Chat"
    >
      <Shield className="h-6 w-6 text-emerald-400 group-hover:text-emerald-300 transition-colors" />
      
      {/* Unread Badge */}
      {totalUnread > 0 && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className={cn(
            'absolute -top-2 -right-2 min-w-[20px] h-5',
            'bg-red-600 text-white text-[9px] font-bold',
            'rounded-full flex items-center justify-center',
            'px-1.5 shadow-xl border-2 border-white'
          )}
        >
          {totalUnread > 99 ? '99+' : totalUnread}
        </motion.span>
      )}
    </motion.button>
  );
};
