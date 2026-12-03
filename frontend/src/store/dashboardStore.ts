import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { dashboardApi, RoleDashboardStats } from '../api/dashboardApi';

interface DashboardState {
  role: string | null;
  stats: RoleDashboardStats | null;
  analytics: any | null;
  isLoading: boolean;
  error: Error | null;
  fetchDashboard: (role: string) => Promise<void>;
  clearError: () => void;
}

export const useDashboardStore = create<DashboardState>()(
  devtools(
    (set) => ({
      role: null,
      stats: null,
      analytics: null,
      isLoading: false,
      error: null,
      fetchDashboard: async (role) => {
        set({ isLoading: true, error: null });
        try {
          const [stats, analytics] = await Promise.all([
            dashboardApi.getStats(role),
            dashboardApi.getAnalytics(role, 30),
          ]);
          set({ role, stats, analytics, isLoading: false });
        } catch (error) {
          set({ error: error as Error, isLoading: false });
        }
      },
      clearError: () => set({ error: null }),
    }),
    { name: 'DashboardStore' }
  )
);
