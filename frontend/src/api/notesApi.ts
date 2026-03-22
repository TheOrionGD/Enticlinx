import { apiClient } from './client';
import { ClinicalNote } from '../types';

export interface CreateNoteRequest {
  title: string;
  content: string;
}

export const notesApi = {
  async getNotes(): Promise<ClinicalNote[]> {
    const response = await apiClient.get('/notes');
    return response.data;
  },

  async getNote(id: string): Promise<ClinicalNote> {
    const response = await apiClient.get(`/notes/${id}`);
    return response.data;
  },

  async createNote(note: CreateNoteRequest): Promise<ClinicalNote> {
    const response = await apiClient.post('/notes', note);
    return response.data;
  },
};