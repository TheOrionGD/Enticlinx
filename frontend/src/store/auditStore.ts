import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { auditApi, AuditReview } from '../api/auditApi';
import { devtools } from 'zustand/middleware';

interface AuditState {
  reviews: AuditReview[];
  isLoading: boolean;
  error: string | null;
  fetchPendingReviews: () => Promise<void>;
  performReview: (extractionId: string, action: 'approve' | 'reject' | 'edit', corrections?: Record<string, string>) => Promise<void>;
  clearError: () => void;
}

export const useAuditStore = create<AuditState>()(
  devtools(
    persist(
      (set, get) => ({
        reviews: [],
        isLoading: false,
        error: null,

        fetchPendingReviews: async () => {
          try {
            set({ isLoading: true, error: null });
            const reviews = await auditApi.getPendingReviews();
            set({ reviews, isLoading: false });
          } catch (error: any) {
            set({ error: error.message || 'Failed to fetch reviews', isLoading: false });
          }
        },

        performReview: async (extractionId, action, corrections) => {
          try {
            set({ isLoading: true });
            await auditApi.performReview(extractionId, { action, corrections });
            // Refresh list
            await get().fetchPendingReviews();
            set({ isLoading: false });
          } catch (error: any) {
            set({ error: error.message || 'Failed to perform review', isLoading: false });
          }
        },

        clearError: () => set({ error: null }),
      }),
      {
        name: 'audit-storage',
      }
    ),
    { name: 'AuditStore' }
  )
);

useAuditStore.persist.clearStorage = () => {
  // Clear on logout if needed
};
