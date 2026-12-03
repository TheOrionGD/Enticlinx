import { apiClient } from './client';
import { AuditLogResponse } from '../types';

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

export interface AuditLogFilters {
  limit?: number;
  skip?: number;
  role?: string;
  user?: string;
  action?: string;
  resource?: string;
  start_date?: string;
  end_date?: string;
  search?: string;
}

export interface PaginatedAuditLogs {
  logs: AuditLogResponse[];
  total: number;
  limit: number;
  skip: number;
  has_more: boolean;
}

export interface AuditLogStats {
  total: number;
  by_role: Array<{ role: string; count: number }>;
  by_action: Array<{ action: string; count: number }>;
  daily_trend: Array<{ date: string; count: number }>;
}

export const auditApi = {
  /**
   * Get system-wide audit logs with filtering and pagination.
   * Requires admin role.
   */
  async getAuditLogs(filters: AuditLogFilters = {}): Promise<PaginatedAuditLogs> {
    const {
      limit = 50,
      skip = 0,
      role,
      user,
      action,
      resource,
      start_date,
      end_date,
      search
    } = filters;

    const params: Record<string, any> = { limit, skip };
    
    if (role && role !== 'all') params.role = role;
    if (user) params.user = user;
    if (action) params.action = action;
    if (resource) params.resource = resource;
    if (start_date) params.start_date = start_date;
    if (end_date) params.end_date = end_date;
    if (search) params.search = search;

    const response = await apiClient.get('/audit/logs', { params });
    return response.data.data;
  },

  /**
   * Get aggregated audit statistics for admin dashboard.
   * Requires admin role.
   */
  async getAuditStats(startDate?: string, endDate?: string): Promise<AuditLogStats> {
    const params: Record<string, string> = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    const response = await apiClient.get('/audit/logs/stats', { params });
    return response.data.data;
  },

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

  async getReview(reviewId: string): Promise<AuditReview> {
    const response = await apiClient.get(`/audit/review/${reviewId}`);
    return response.data.data;
  },

  async exportLogs(): Promise<Blob> {
    const response = await apiClient.get('/audit/export', {
      responseType: 'blob'
    });
    return response.data;
  },

  async getQueue(limit = 50, skip = 0): Promise<AuditReview[]> {
    const response = await apiClient.get('/audit/pending', {
      params: { limit, skip }
    });
    return response.data.data;
  },
};

