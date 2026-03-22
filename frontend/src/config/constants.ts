import { env } from './env';

export const APP_CONFIG = {
  NAME: 'EntityEase',
  VERSION: '1.0.0-PRO',
  /** Backend API base URL — sourced from VITE_API_URL */
  API_BASE_URL: env.apiUrl,
};

export const ENTITY_COLORS: Record<string, string> = {
  PROBLEM: 'text-clinical-rose bg-clinical-rose/10 border-clinical-rose/20',
  SYMPTOM: 'text-clinical-amber bg-clinical-amber/10 border-clinical-amber/20',
  MEDICATION: 'text-clinical-slate bg-clinical-slate/10 border-clinical-slate/20',
  PROCEDURE: 'text-clinical-teal bg-clinical-teal/10 border-clinical-teal/20',
  ANATOMY: 'text-clinical-violet bg-clinical-violet/10 border-clinical-violet/20',
};

export const ROLES = {
  CLINICIAN: 'clinician',
  ADMIN: 'admin',
  AUDITOR: 'auditor',
} as const;
