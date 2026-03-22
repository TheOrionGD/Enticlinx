import { apiClient } from './client';

export interface DashboardStats {
  totalNotes: number;
  processedNotes: number;
  pendingNotes: number;
  averageConfidence: number;
  totalEntities: number;
  recentActivity: Array<{
    id: string;
    type: string;
    description: string;
    timestamp: string;
  }>;
}

export const dashboardApi = {
  async getStats(): Promise<DashboardStats> {
    const response = await apiClient.get('/dashboard/stats');
    return response.data;
  },
};