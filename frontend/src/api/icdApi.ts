import { apiClient } from './client';

export interface ICDCode {
  code: string;
  text: string;
  type: string;
  confidence: number;
}

export interface ICDGenerateResponse {
  icd_codes: ICDCode[];
  average_confidence: number;
  entity_count: number;
}

export const icdApi = {
  async generate(noteText: string, noteId?: string): Promise<ICDGenerateResponse> {
    const response = await apiClient.post('/icd/generate', {
      note_text: noteText,
      note_id: noteId,
    });
    return response.data.data;
  },
};
