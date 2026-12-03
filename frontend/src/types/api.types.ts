import { Entity } from './entity.types';

export interface ClinicalNote {
  id: string;
  title: string;
  content: string;
  patient_name?: string;
  patient_metadata?: {
    age?: string;
    vitals?: {
      bp?: string;
      hr?: string;
      temp?: string;
    };
    symptoms?: string[];
    [key: string]: any;
  } | null;
  status: 'CREATED' | 'PROCESSING' | 'AI_PROCESSED' | 'DOCTOR_REVIEW' | 'AUDIT' | 'FINALIZED' | 'ERROR';
  review_priority?: string;
  entities: Entity[];
  clinicalIntelligence?: any;
  confidence: number | null;
  modelVersion?: string;
  processedAt: string | null;
  latencyMs: number | null;
  created_at: string;
  created_by: string;
}


export interface ApiResponse<T> {
  data: T;
  status: number;
  message?: string;
}

export interface AuditReview {
  id: string;
  note_id: string;
  note: {
    title: string;
    content: string;
    created_by: string;
  };
  entities: Array<any>;
  icd_codes: string[];
  confidence_scores: number[];
  average_confidence: number;
  audit_status: string;
  created_at: string;
}

export interface RoleDashboardStats {
  // Admin
  total_users?: number;
  total_notes?: number;
  total_ai_requests?: number;
  notes_per_day?: Array<{ date: string; count: number }>;
  api_usage?: Array<{ date: string; count: number }>;
  // Clinician
  patients_handled?: number;
  notes_created?: number;
  pending_notes?: number;
  // Auditor
  pending_reviews?: number;
  approved?: number;
  rejected?: number;
  edited?: number;
  // Common
  notes_today?: number;
}

export interface AuditorStats {
  pending_reviews: number;
  approved: number;
  rejected: number;
  edited: number;
  notes_today: number;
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
  clinical_intelligence?: any;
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
  details?: any;
}

export interface WSMessage {
  type: 'connected' | 'audit_update' | 'extraction_complete' | 'chat_message' | 'error';
  extraction_id?: string;
  note_id?: string;
  action?: string;
  status?: string;
  timestamp?: string;
  from_user_id?: string;
  from_username?: string;
  target_user_id?: string;
  content?: string;
  message?: string;
  [key: string]: any;
}

export interface AnalyticsTrend {
  date: string;
  count: number;
}

export interface AdminAnalytics {
  notes_per_day: AnalyticsTrend[];
  api_usage: AnalyticsTrend[];
  total_users: number;
  total_extractions: number;
  rejection_rate: number;
  avg_daily_notes: number;
}

export interface AuditorAnalytics {
  review_trends: Array<{
    date: string;
    approved: number;
    rejected: number;
    edited: number;
  }>;
  pending_reviews: number;
  rejection_rate: number;
}

export interface ClinicianAnalytics {
  own_notes: number;
  pending_reviews: number;
  recent_notes: Array<{
    title: string;
    created_at: string;
    status: string;
  }>;
}
