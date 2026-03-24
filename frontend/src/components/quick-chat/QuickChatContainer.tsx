import React from 'react';
import { AnimatePresence } from 'motion/react';
import { QuickChatToggle } from './QuickChatToggle';
import { QuickChatPanel } from './QuickChatPanel';

/**
 * QuickChatContainer - Main container for Quick Chat module
 * Combines the floating toggle button and expandable chat panel
 * Uses AnimatePresence for smooth transitions between states
 */
export const QuickChatContainer: React.FC = () => {
  return (
    <AnimatePresence>
      <QuickChatPanel />
      <QuickChatToggle />
    </AnimatePresence>
  );
};
