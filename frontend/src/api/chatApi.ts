import { apiClient } from './client';
import type { ChatRequest, ChatResponse } from '../types';

interface ChatResponseWrapper {
  success: boolean;
  state: string;
  error_code?: string;
  data: ChatResponse;
  message?: string;
}

export const chatApi = {
  /**
   * Send message to AI chat endpoint
   * Calls ML_core: HANService + BioBERTService + ICDEngine (logged in response.usage)
   */
  async sendMessage(message: string): Promise<ChatResponse> {
    const response = await apiClient.post<ChatResponseWrapper>('/chat', {
      message
    } as ChatRequest);
    return response.data.data;
  }
};

export * from './chatApi';
