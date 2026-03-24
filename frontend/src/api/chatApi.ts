import { apiClient } from './client';
import type { ChatRequest, ChatResponse } from '../types';

export const chatApi = {
  /**
   * Send message to AI chat endpoint
   * Calls ML_core: HANService + BioBERTService + ICDEngine (logged in response.usage)
   */
  async sendMessage(message: string): Promise<ChatResponse> {
    const response = await apiClient.post<ChatResponse>('/api/v1/chat', {
      message
    } as ChatRequest);
    return response.data;
  }
};

export * from './chatApi';
