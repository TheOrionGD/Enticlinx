import { apiClient } from './client';

export interface AuditReview {
  id: string;
  note_id: string;
  note: {
    title: string;
    content: string;
    created_by: string;
  };
  entities: Array<any>;
  icd_codes: string[];
  confidence_scores: number[];
  average_confidence: number;
  created_at: string;
  audit_status: string;
}

export const auditApi = {
  async getPendingReviews(limit = 20, skip = 0): Promise<AuditReview[]> {
    const response = await apiClient.get('/audit/pending', {
      params: { limit, skip }
    });
    return response.data.data;
  },

  async performReview(extractionId: string, actionData: { action: 'approve' | 'reject' | 'edit'; corrections?: Record<string, string> }) {
    const response = await apiClient.post(`/audit/review/${extractionId}`, actionData);
    return response.data;
  },

  async getReviewHistory(extractionId: string): Promise<any[]> {
    const response = await apiClient.get(`/audit/${extractionId}/history`);
    return response.data.data;
  },

  async getMyReviews(): Promise<any[]> {
    const response = await apiClient.get('/audit/my-reviews');
    return response.data.data ?? [];
  },
};
