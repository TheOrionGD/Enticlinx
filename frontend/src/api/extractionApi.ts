/**
 * Extraction API Client for Enticlinx Frontend
 * Handles clinical entity extraction endpoints with standardized response parsing.
 */

import { apiClient } from './client';

// ─────────────────────────────────────────────────────────────────────────────
// Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

export interface StartExtractionRequest {
  noteId: string;
  noteText?: string;
}

export interface JobStatus {
  jobId: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress?: number;
  result?: ExtractionResponse;
  error?: string;
}

export interface ExtractionResponse {
  id: string;
  note_id: string;
  entities: Entity[];
  icd_codes: string[];
  confidence_scores: number[];
  average_confidence: number;
  latency_ms: number;
  model_version: string;
  requires_review: boolean;
  created_at: string;
  clinical_intelligence?: any;
}

export interface Entity {
  text: string;
  type: string;
  confidence: number;
  icd_code: string;  // Standardized field name
  icd_confidence?: number;
  span?: number[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
  code?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// API Functions
// ─────────────────────────────────────────────────────────────────────────────

export const extractionApi = {
  /**
   * Start a new extraction job for a clinical note.
   * 
   * @param noteId - The note ID to extract entities from
   * @param noteText - Optional: direct note text (bypasses note lookup)
   * @returns Job ID for tracking extraction progress
   */
  async startExtraction(noteId: string, noteText?: string): Promise<{ jobId: string; status: string }> {
    const response = await apiClient.post<ApiResponse<{ job_id: string; note_id: string; status: string }>>(
      '/extraction',
      { 
        note_id: noteId,
        note_text: noteText
      }
    );
    
    const data = response.data;
    if (data.success && data.data) {
      return {
        jobId: data.data.job_id,
        status: data.data.status || 'PENDING'
      };
    }
    
    throw new Error(data.error || 'Failed to start extraction');
  },

  async analyzeNote(noteId: string): Promise<ExtractionResponse> {
    const response = await apiClient.post<ApiResponse<ExtractionResponse>>('/extraction/ai/analyze-note', {
      note_id: noteId
    });

    const data = response.data;
    if (data.success && data.data) {
      return data.data;
    }

    throw new Error(data.error || 'AI analysis failed');
  },

  /**
   * Get extraction result by extraction ID.
   * 
   * @param extractionId - The extraction ID
   * @returns Extraction result with entities
   */
  async getExtractionResult(extractionId: string): Promise<ExtractionResponse> {
    const response = await apiClient.get<ApiResponse<ExtractionResponse>>(`/extraction/${extractionId}`);
    
    const data = response.data;
    if (data.success && data.data) {
      return data.data;
    }
    
    throw new Error(data.error || 'Extraction not found');
  },

  /**
   * Get extraction result by job ID.
   * Links job to extraction result for frontend polling.
   * 
   * @param jobId - The job ID returned from startExtraction
   * @returns Job status and extraction result if completed
   */
  async getExtractionByJob(jobId: string): Promise<JobStatus> {
    const response = await apiClient.get<ApiResponse<any>>(`/extraction/job/${jobId}`);
    
    const data = response.data;
    if (!data.success) {
      throw new Error(data.error || 'Failed to get extraction status');
    }
    
    // Handle job status responses
    if (data.data?.processing) {
      return {
        jobId: jobId,
        status: data.data.status || 'PROCESSING',
        progress: 50,
        result: undefined
      };
    }
    
    if (data.data?.failed) {
      return {
        jobId: jobId,
        status: 'FAILED',
        error: data.data.error
      };
    }
    
    // Completed extraction
    if (data.data) {
      return {
        jobId: jobId,
        status: 'COMPLETED',
        progress: 100,
        result: data.data
      };
    }
    
    throw new Error('Unexpected response format');
  },

  /**
   * Poll extraction status until completed or failed.
   * 
   * @param jobId - The job ID to poll
   * @param maxAttempts - Maximum polling attempts (default: 30)
   * @param interval - Polling interval in ms (default: 2000)
   * @returns Final extraction result
   */
  async pollExtraction(
    jobId: string,
    maxAttempts: number = 30,
    interval: number = 2000
  ): Promise<ExtractionResponse> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const status = await this.getExtractionByJob(jobId);
      
      if (status.status === 'COMPLETED' && status.result) {
        return status.result;
      }
      
      if (status.status === 'FAILED') {
        throw new Error(status.error || 'Extraction failed');
      }
      
      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, interval));
    }
    
    throw new Error('Extraction polling timed out');
  },

  /**
   * Perform a review action on a specific extraction or entity.
   */
  async performReview(extractionId: string, actionData: { action: 'approve' | 'reject' | 'edit'; entityIndex?: number; corrections?: Record<string, string> }) {
    const response = await apiClient.post(`/extraction/${extractionId}/review`, actionData);
    return response.data;
  },

  /**
   * Upload a clinical document file.
   */
  async uploadFile(file: File): Promise<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    
    // axios handles multipart/form-data automatically when we pass FormData
    const response = await apiClient.post<ApiResponse<any>>('/upload/file', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    
    return response.data;
  },
};

export default extractionApi;
