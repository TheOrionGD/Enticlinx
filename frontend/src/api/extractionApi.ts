import { apiClient } from './client';
import { ExtractionResponse } from '../types';

export interface StartExtractionRequest {
  noteId: string;
}

export interface JobStatus {
  jobId: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress?: number;
  result?: ExtractionResponse;
  error?: string;
}

export const extractionApi = {
  async startExtraction(noteId: string): Promise<{ jobId: string }> {
    const response = await apiClient.post('/extraction', { noteId });
    return { jobId: response.data.job_id };
  },

  async getExtractionResult(noteId: string): Promise<ExtractionResponse> {
    const response = await apiClient.get(`/extraction/${noteId}`);
    return response.data;
  },

  async getJobStatus(jobId: string): Promise<JobStatus> {
    const response = await apiClient.get(`/jobs/${jobId}`);
    return response.data;
  },
};