import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * QuickChat Store - Zustand store for Quick Chat module state management
 * Manages panel open/close state, active tab, and unread message counts
 */
interface QuickChatState {
  isOpen: boolean;
  activeTab: 'ai' | 'user';
  unreadCounts: {
    ai: number;
    user: number;
  };
}

interface QuickChatActions {
  toggle: () => void;
  open: () => void;
  close: () => void;
  setActiveTab: (tab: 'ai' | 'user') => void;
  incrementUnread: (tab: 'ai' | 'user') => void;
  clearUnread: (tab: 'ai' | 'user') => void;
  resetAll: () => void;
}

export const useQuickChatStore = create<QuickChatState & QuickChatActions>()(
  persist(
    (set, get) => ({
      // Initial state
      isOpen: false,
      activeTab: 'ai',
      unreadCounts: { ai: 0, user: 0 },

      // Actions
      toggle: () => set((state) => ({ 
        isOpen: !state.isOpen 
      })),

      open: () => set({ isOpen: true }),

      close: () => set({ isOpen: false }),

      setActiveTab: (tab) => set({ 
        activeTab: tab,
        // Clear unread for the tab being activated
        unreadCounts: {
          ...get().unreadCounts,
          [tab]: 0
        }
      }),

      incrementUnread: (tab) => set((state) => ({
        unreadCounts: {
          ...state.unreadCounts,
          [tab]: state.unreadCounts[tab] + 1
        }
      })),

      clearUnread: (tab) => set((state) => ({
        unreadCounts: {
          ...state.unreadCounts,
          [tab]: 0
        }
      })),

      resetAll: () => set({
        isOpen: false,
        activeTab: 'ai',
        unreadCounts: { ai: 0, user: 0 }
      }),
    }),
    {
      name: 'quickchat-storage',
      partialize: (state) => ({ 
        isOpen: state.isOpen,
        activeTab: state.activeTab,
        // Note: unreadCounts intentionally NOT persisted - session-only
      }),
    }
  )
);
