import React from 'react';
import { motion } from 'motion/react';
import { MessageSquare } from 'lucide-react';
import { useQuickChatStore } from '../../store/quickChatStore';
import { cn } from '../../lib/utils';

/**
 * QuickChatToggle - Floating toggle button for Quick Chat
 * Fixed position at bottom-right corner with gold/amber styling
 */
export const QuickChatToggle: React.FC = () => {
  const { toggle, unreadCounts } = useQuickChatStore();
  const totalUnread = unreadCounts.ai + unreadCounts.user;

  return (
    <motion.button
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={toggle}
      className={cn(
        'fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full',
        'bg-gradient-to-br from-gold-500 to-gold-600',
        'shadow-[0_8px_32px_rgba(245,158,11,0.4)]',
        'flex items-center justify-center',
        'transition-all duration-200',
        'hover:shadow-[0_12px_40px_rgba(245,158,11,0.5)]',
        'focus:outline-none focus:ring-2 focus:ring-gold-400 focus:ring-offset-2 focus:ring-offset-base-950'
      )}
      aria-label="Toggle Quick Chat"
    >
      <MessageSquare className="h-6 w-6 text-base-950" />
      
      {/* Unread Badge */}
      {totalUnread > 0 && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className={cn(
            'absolute -top-1 -right-1 min-w-[20px] h-5',
            'bg-clinical-rose text-white text-[10px] font-bold',
            'rounded-full flex items-center justify-center',
            'px-1 shadow-lg'
          )}
        >
          {totalUnread > 99 ? '99+' : totalUnread}
        </motion.span>
      )}
    </motion.button>
  );
};
