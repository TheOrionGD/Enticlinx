/**
 * ICD Code API Client for Enticlinx Frontend
 * Handles ICD code search and generation with standardized response parsing.
 */

import { apiClient } from './client';

// ─────────────────────────────────────────────────────────────────────────────
// Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

export interface ICDCode {
  code: string;        // ICD code (e.g., "I10")
  title: string;      // Full title
  description?: string; // Optional description
  parent_code?: string;  // Parent in hierarchy
  level?: number;        // Hierarchy level
}

export interface ICDResult {
  code: string;
  title: string;
  description?: string;
  confidence?: number;
  icd_code?: string;  // Alternative field name
}

export interface ICDGenerateRequest {
  note_text: string;
  note_id?: string;
}

export interface ICDGenerateResponse {
  icd_codes: ICDResult[];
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

export const icdApi = {
  /**
   * Generate ICD codes from clinical note text using AI pipeline.
   * 
   * @param noteText - Clinical note content
   * @param noteId - Optional note ID
   * @returns Generated ICD codes with confidence scores
   */
  async generate(noteText: string, noteId?: string): Promise<ICDGenerateResponse> {
    const response = await apiClient.post<ApiResponse<ICDGenerateResponse>>(
      '/icd/generate',
      {
        note_text: noteText,
        note_id: noteId,
      }
    );
    
    const data = response.data;
    if (data.success && data.data) {
      return {
        icd_codes: data.data.icd_codes || [],
        average_confidence: data.data.average_confidence || 0,
        entity_count: data.data.entity_count || 0
      };
    }
    
    throw new Error(data.error || 'Failed to generate ICD codes');
  },

  /**
   * Search ICD codes by code or description.
   * 
   * @param params - Search parameters
   * @returns Search results with pagination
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
    
    const response = await apiClient.get<ApiResponse<{
      results: ICDResult[];
      total: number;
      limit: number;
      offset: number;
    }>>(`/icd/search?${searchParams.toString()}`);
    
    const data = response.data;
    if (data.success && data.data) {
      return {
        results: data.data.results || [],
        total: data.data.total || 0,
        limit: data.data.limit || limit,
        offset: data.data.offset || offset
      };
    }
    
    throw new Error(data.error || 'ICD search failed');
  },

  /**
   * Get a specific ICD code by its code identifier.
   * 
   * @param code - ICD code to look up
   * @returns ICD code details
   */
  async getCode(code: string): Promise<ICDResult> {
    const response = await apiClient.get<ApiResponse<ICDResult>>(
      `/icd/codes/${encodeURIComponent(code)}`
    );
    
    const data = response.data;
    if (data.success && data.data) {
      return {
        code: data.data.code || code,
        title: data.data.title || '',
        description: data.data.description,
        confidence: data.data.confidence
      };
    }
    
    throw new Error(data.error || `ICD code '${code}' not found`);
  },

  /**
   * Get statistics about the ICD code database.
   * 
   * @returns Database statistics
   */
  async getStats(): Promise<{ 
    total_codes: number; 
    chapter_distribution: Record<string, number> 
  }> {
    const response = await apiClient.get<ApiResponse<{
      total_codes: number;
      chapter_distribution: Record<string, number>;
    }>>('/icd/stats');
    
    const data = response.data;
    if (data.success && data.data) {
      return {
        total_codes: data.data.total_codes || 0,
        chapter_distribution: data.data.chapter_distribution || {}
      };
    }
    
    throw new Error(data.error || 'Failed to get ICD stats');
  },

  /**
   * Search ICD codes by title or code.
   * Convenience method for simple searches.
   * 
   * @param query - Search query
   * @param limit - Maximum results (default: 10)
   * @returns Array of matching ICD codes
   */
  async quickSearch(query: string, limit: number = 10): Promise<ICDResult[]> {
    const result = await this.search({ query, limit });
    return result.results;
  },

  /**
   * Validate an ICD code exists.
   * 
   * @param code - ICD code to validate
   * @returns True if code exists
   */
  async validate(code: string): Promise<boolean> {
    try {
      await this.getCode(code);
      return true;
    } catch {
      return false;
    }
  }
};

export default icdApi;
