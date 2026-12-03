import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * QuickChat Store - Zustand store for Quick Chat module state management
 * Manages panel open/close state and AI chat state
 */
interface QuickChatState {
  isOpen: boolean;
  activeTab: 'ai';
  unreadCounts: {
    ai: number;
  };
  isAIReady: boolean;
  isConnected: boolean;
}

interface QuickChatActions {
  toggle: () => void;
  open: () => void;
  close: () => void;
  incrementUnread: () => void;
  clearUnread: () => void;
  setAIReady: (ready: boolean) => void;
  setWSConnected: (connected: boolean) => void;
  resetAll: () => void;
}

export const useQuickChatStore = create<QuickChatState & QuickChatActions>()(
  persist(
    (set, get) => ({
      // Initial state
      isOpen: false,
      activeTab: 'ai',
      unreadCounts: { ai: 0 },
      isAIReady: false,
      isConnected: false,

      // Actions
      toggle: () => set((state) => ({ 
        isOpen: !state.isOpen 
      })),

      open: () => set({ isOpen: true }),

      close: () => set({ isOpen: false }),

      incrementUnread: () => set((state) => ({
        unreadCounts: {
          ...state.unreadCounts,
          ai: state.unreadCounts.ai + 1
        }
      })),

      clearUnread: () => set((state) => ({
        unreadCounts: {
          ...state.unreadCounts,
          ai: 0
        }
      })),
      
      setAIReady: (ready: boolean) => set({ isAIReady: ready }),

      setWSConnected: (connected: boolean) => set({ isConnected: connected }),

      resetAll: () => set({
        isOpen: false,
        activeTab: 'ai',
        unreadCounts: { ai: 0 },
        isAIReady: false,
        isConnected: false
      }),
    }),
    {
      name: 'quickchat-storage',
      partialize: (state) => ({ 
        isOpen: state.isOpen,
      }),
    }
  )
);
