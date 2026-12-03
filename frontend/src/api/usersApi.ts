import { apiClient } from './client';

export interface UserRecord {
  id?: string;
  email: string;
  name?: string;
  role: string;
  created_at?: string;
  last_login?: string;
}

export interface CreateUserPayload {
  email: string;
  role: string;
}

export interface UpdateRolePayload {
  email: string;
  role: string;
}

export interface SystemHealth {
  database: string;
  api: string;
  ml_engine: string;
  total_users: number;
  total_notes: number;
  total_extractions: number;
  pending_reviews: number;
}

export const usersApi = {
  async getAll(): Promise<UserRecord[]> {
    const response = await apiClient.get('/admin/users');
    return response.data.data;
  },

  async create(payload: CreateUserPayload): Promise<UserRecord> {
    const response = await apiClient.post('/admin/users', payload);
    return response.data.data;
  },

  async updateRole(payload: UpdateRolePayload): Promise<void> {
    await apiClient.put('/admin/users/role', payload);
  },

  async deleteUser(email: string): Promise<void> {
    await apiClient.delete(`/admin/users/${encodeURIComponent(email)}`);
  },

  async getSystemHealth(): Promise<SystemHealth> {
    const response = await apiClient.get('/admin/health');
    return response.data.data;
  },

  async getLogs(limit = 50, skip = 0, roleFilter = 'all') {
    const params: Record<string, any> = { limit, skip };
    if (roleFilter && roleFilter !== 'all') {
      params.role = roleFilter;
    }
    const response = await apiClient.get('/admin/logs', {
      params
    });
    return response.data.data;
  },
};
