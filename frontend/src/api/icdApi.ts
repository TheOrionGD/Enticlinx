import { apiClient } from './client';
import { ICDResult } from '../types/entity.types';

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

export interface ICDSearchResponse {
  results: ICDResult[];
  total: number;
  limit: number;
  offset: number;
}

export interface ICDSearchParams {
  query: string;
  limit?: number;
  offset?: number;
  fuzzy?: boolean;
  chapter?: string;
  category?: string;
}

export const icdApi = {
  /**
   * Generate ICD codes from clinical note text using AI pipeline.
   */
  async generate(noteText: string, noteId?: string): Promise<ICDGenerateResponse> {
    const response = await apiClient.post('/icd/generate', {
      note_text: noteText,
      note_id: noteId,
    });
    return response.data.data;
  },

  /**
   * Search ICD codes by code or description.
   * 
   * @param params - Search parameters
   * @param params.query - Search query (minimum 2 characters)
   * @param params.limit - Maximum results to return (default: 50)
   * @param params.offset - Offset for pagination (default: 0)
   * @param params.fuzzy - Enable fuzzy search for typo tolerance (default: false)
   * @param params.chapter - Optional filter by chapter
   * @param params.category - Optional filter by category prefix
   * @returns Search results with pagination info
   */
  async search(params: ICDSearchParams): Promise<ICDSearchResponse> {
    const { query, limit = 50, offset = 0, fuzzy = false, chapter, category } = params;
    
    const searchParams = new URLSearchParams({
      q: query,
      limit: limit.toString(),
      offset: offset.toString(),
      fuzzy: fuzzy.toString(),
    });
    
    if (chapter) {
      searchParams.append('chapter', chapter);
    }
    if (category) {
      searchParams.append('category', category);
    }
    
    const response = await apiClient.get(`/icd/search?${searchParams.toString()}`);
    return response.data.data;
  },

  /**
   * Get a specific ICD code by its code identifier.
   */
  async getCode(code: string): Promise<ICDResult> {
    const response = await apiClient.get(`/icd/codes/${encodeURIComponent(code)}`);
    return response.data.data;
  },

  /**
   * Get statistics about the ICD code database.
   */
  async getStats(): Promise<{ total_codes: number; chapter_distribution: Record<string, number> }> {
    const response = await apiClient.get('/icd/stats');
    return response.data.data;
  },
};
