import { apiClient } from './client';

export interface LoginRequest {
  username_or_email: string;
  password: string;
}

export interface BackendUser {
  id: string;
  username: string;
  email: string;
  role: string;
  created_at: string;
  is_active: boolean;
  created_by?: string;
}

export interface LoginResponse {
  data: {
    user: BackendUser;
  };
  message: string;
}

export interface GetMeResponse {
  data: {
    user: BackendUser;
  };
}

export const authApi = {
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post('/auth/login', credentials);
    return response.data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async getMe(): Promise<BackendUser> {
    const response = await apiClient.get<GetMeResponse>('/auth/me');
    return response.data.data.user;
  },

  async updateMe(data: any): Promise<void> {
    await apiClient.put('/auth/me', data);
  },
};