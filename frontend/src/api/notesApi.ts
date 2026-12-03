import { apiClient } from './client';
import { ClinicalNote, ApiResponse } from '../types/api.types';

export interface CreateNoteRequest {
  title: string;
  content: string;
  patient_name?: string;
  patient_metadata?: any;
}


export const notesApi = {
  async getNotes(): Promise<ClinicalNote[]> {
    const response = await apiClient.get('/notes');
    return response.data.data;
  },

  async getNote(id: string): Promise<ClinicalNote> {
    const response = await apiClient.get(`/notes/${id}`);
    return response.data.data;
  },

  async createNote(note: CreateNoteRequest): Promise<ClinicalNote> {
    const response = await apiClient.post('/notes', note);
    return response.data.data;
  },

  async updateNote(id: string, note: CreateNoteRequest): Promise<ClinicalNote> {
    const response = await apiClient.put(`/notes/${id}`, note);
    return response.data.data;
  },

  async deleteNote(id: string): Promise<boolean> {
    const response = await apiClient.delete(`/notes/${id}`);
    return response.data.data;
  },

  async updateStatus(id: string, status: string): Promise<ClinicalNote> {
    const response = await apiClient.post<ApiResponse<ClinicalNote>>(`/notes/${id}/transition`, {
      status: status.toUpperCase()
    });
    return response.data.data;
  },

  async analyzeInsights(content: string, patientName?: string): Promise<any[]> {
    const response = await apiClient.post('/notes/analyze-insights', {
      content,
      patient_name: patientName
    });
    return response.data.data;
  },

  async lockNote(id: string): Promise<ClinicalNote> {
    const response = await apiClient.post(`/notes/${id}/lock`);
    return response.data.data;
  },

  async unlockNote(id: string): Promise<boolean> {
    const response = await apiClient.post(`/notes/${id}/unlock`);
    return response.data.data;
  },
};