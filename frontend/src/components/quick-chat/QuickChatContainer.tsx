import React from 'react';
import { AnimatePresence } from 'motion/react';
import { QuickChatToggle } from './QuickChatToggle';
import { SplitQuickChatPanel } from './SplitQuickChatPanel';

/**
 * QuickChatContainer - Main container for Quick Chat module
 * Combines the floating toggle button and expandable chat panel
 * Uses AnimatePresence for smooth transitions between states
 * 
 * Features:
 * - Split view mode with AI Assistant and Team Chat side by side
 * - Tabbed view mode for compact usage
 * - Toggle between view modes using buttons in header
 * - Draggable divider for flexible panel sizing in split view
 */
export const QuickChatContainer: React.FC = () => {
  return (
    <AnimatePresence>
      <SplitQuickChatPanel />
      <QuickChatToggle />
    </AnimatePresence>
  );
};

