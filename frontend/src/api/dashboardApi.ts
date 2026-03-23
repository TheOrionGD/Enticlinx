import { apiClient } from './client';

export interface RoleDashboardStats {
  // Admin
  total_users?: number;
  total_notes?: number;
  total_ai_requests?: number;
  notes_per_day?: Array<{ date: string; count: number }>;
  api_usage?: Array<{ date: string; count: number }>;
  // Clinician
  patients_handled?: number;
  notes_created?: number;
  pending_notes?: number;
  // Auditor
  pending_reviews?: number;
  approved?: number;
  rejected?: number;
  edited?: number;
  // Common
  notes_today?: number;
}

export interface DashboardStatsResponse {
  data: RoleDashboardStats;
}

export const dashboardApi = {
  async getStats(role: string): Promise<RoleDashboardStats> {
    const response = await apiClient.get('/dashboard/stats', {
      params: { role }
    });
    return response.data.data;
  },

async getAnalytics(role: string, days: number = 30): Promise<any> {
    const response = await apiClient.get(`/analytics/${role}`, {
      params: { days }
    });
    return response.data.data;
  },
};

