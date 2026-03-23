import { apiClient } from './client';
import { User } from '../types';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SyncUserRequest {
  email: string;
  uid: string;
  role: string;
  name: string;
}

export interface LoginResponse {
  user: User;
  token: string;
}

export const authApi = {
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post('/auth/login', credentials);
    return response.data;
  },

  async getMe(): Promise<{ data: User }> {
    const response = await apiClient.get('/auth/me');
    return response.data;
  },

  async verifyToken(): Promise<User> {
    const response = await apiClient.get('/auth/verify');
    return response.data;
  },

  async syncUser(data: SyncUserRequest): Promise<void> {
    const response = await apiClient.post('/auth/sync-user', data);
    return response.data;
  },
};