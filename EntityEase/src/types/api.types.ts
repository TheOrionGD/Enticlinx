import { Entity } from './entity.types';

export interface ApiResponse<T> {
  data: T;
  status: number;
  message?: string;
}

export interface ApiError {
  code: string;
  message: string;
}

export interface ExtractionResponse {
  noteId: string;
  processedAt: string;
  latencyMs: number;
  entities: Entity[];
  modelVersion: string;
  overallConfidence: number;
}

export interface AuditLogResponse {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  action: string;
  status: 'success' | 'failure';
  details?: string;
}
