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
  recent_suggestions?: Array<{
    id: number;
    text: string;
    code: string;
    confidence: number;
    status: 'pending' | 'accepted' | 'rejected';
  }>;
  // Auditor
  pending_reviews?: number;
  approved?: number;
  rejected?: number;
  edited?: number;
  // Common
  notes_today?: number;
  avg_latency?: number;
}

export interface Constant {
  key: string;
  name: string;
  type: string;
  data: Record<string, any>;
}

export interface Department {
  name: string;
  code: string;
  color: string;
  is_active: boolean;
}

export interface ICDCode {
  code: string;
  title: string;
  parent_code?: string;
  level: number;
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

  // NEW STATIC DATA ENDPOINTS
  async getConstants(): Promise<Constant[]> {
    const response = await apiClient.get('/dashboard/constants');
    return response.data.data;
  },

  async getConstant(key: string): Promise<Constant> {
    const response = await apiClient.get(`/dashboard/constants/${key}`);
    return response.data.data;
  },

  async getDepartments(): Promise<Department[]> {
    const response = await apiClient.get('/dashboard/departments');
    return response.data.data;
  },

  async searchIcdCodes(query: string, limit: number = 50): Promise<ICDCode[]> {
    const response = await apiClient.get('/dashboard/icd-codes/search', {
      params: { q: query, limit }
    });
    return response.data.data;
  },

  async getIcdCode(code: string): Promise<ICDCode> {
    const response = await apiClient.get(`/dashboard/icd-codes/${code}`);
    return response.data.data;
  }
};
