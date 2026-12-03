/**
 * Core types for Enticlinx
 * Re-exported from specific type files
 */

export * from './api.types';
export * from './entity.types';
export * from './user.types';

/**
 * Chat API Types
 */
export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  reply: string;
  usage: Record<string, boolean>;  // e.g. { "han_service": true, "biobert_service": true }
  icd_suggestions?: Array<{
    code: string;
    title?: string;
    description?: string;
    confidence: number;
  }>;
}

/**
 * WebSocket Message Types for User Chat
 */
export interface WSMessage {
  type: 'chat_message' | 'connected' | 'pong' | 'error' | 'audit_update' | 'extraction_complete' | 'typing';
  from_user_id?: string;
  from_username?: string;
  target_user_id?: string;
  content?: string;
  timestamp?: string;
  role?: string;
  extraction_id?: string;
  note_id?: string;
  status?: string;
  channel?: string;
  message?: string;
}

export type MessageRole = 'user' | 'ai' | 'system';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  usage?: Record<string, boolean>;  // AI only
  icd_suggestions?: Array<{
    code: string;
    title?: string;
    description?: string;
    confidence: number;
  }>;
}
