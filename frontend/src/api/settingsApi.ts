import { apiClient } from './client';

export interface SystemSettings {
  platform_name: string;
  support_email: string;
  enable_icd_suggestions: boolean;
  auto_approval_threshold: number;
  escalate_icd_conflicts: boolean;
  escalate_low_frequency: boolean;
  require_double_signoff: boolean;
}

export const settingsApi = {
  async getSettings(): Promise<SystemSettings> {
    const response = await apiClient.get('/settings');
    return response.data.data;
  },

  async updateSettings(settings: Partial<SystemSettings>): Promise<SystemSettings> {
    const response = await apiClient.put('/settings', settings);
    return response.data.data;
  }
};
