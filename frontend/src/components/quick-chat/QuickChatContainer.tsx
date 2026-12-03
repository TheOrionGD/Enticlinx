import React from 'react';
import { AnimatePresence } from 'motion/react';
import { QuickChatToggle } from './QuickChatToggle';
import { SplitQuickChatPanel } from './SplitQuickChatPanel';
import { useQuickChatStore } from '../../store/quickChatStore';

/**
 * QuickChatContainer - Main container for Quick Chat module
 * Combines the floating toggle button and expandable chat panel
 * Uses AnimatePresence for smooth transitions between states
 */
export const QuickChatContainer: React.FC = () => {
  const { isOpen } = useQuickChatStore();

  return (
    <>
      <AnimatePresence>
        {isOpen && <SplitQuickChatPanel key="quick-chat-panel" />}
      </AnimatePresence>
      <QuickChatToggle key="quick-chat-toggle" />
    </>
  );
};
