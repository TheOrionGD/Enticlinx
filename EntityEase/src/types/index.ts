import { Entity, EntityType, ICDResult } from './entity.types';
import { User, UserRole, AuthState } from './user.types';
import { ApiResponse, ApiError, ExtractionResponse, AuditLogResponse } from './api.types';

export type {
  Entity,
  EntityType,
  ICDResult,
  User,
  UserRole,
  AuthState,
  ApiResponse,
  ApiError,
  ExtractionResponse,
  AuditLogResponse
};

export interface ClinicalNote {
  id: string;
  title: string;
  content: string;
  status: 'pending' | 'processed' | 'error';
  createdAt: string;
  processedAt?: string;
  latencyMs?: number;
  entities?: Entity[];
  confidence?: number;
}
