import { env } from './env';

export const APP_CONFIG = {
  NAME: 'EntityEase',
  VERSION: '1.0.0-PRO',
  /** Backend API base URL — sourced from VITE_API_URL */
  API_BASE_URL: env.apiUrl,
};

export const ROLES = {
  ADMIN: 'admin',
  CLINICIAN: 'clinician',
  AUDITOR: 'auditor',
  USER: 'user',
} as const;

export const ENTITY_COLORS: Record<string, string> = {
  PROBLEM: 'text-red-500 bg-red-100 border-red-200',
  SYMPTOM: 'text-orange-500 bg-orange-100 border-orange-200',
  MEDICATION: 'text-blue-500 bg-blue-100 border-blue-200',
  PROCEDURE: 'text-green-500 bg-green-100 border-green-200',
  ANATOMY: 'text-purple-500 bg-purple-100 border-purple-200',
};

/**
 * Usage in components for dynamic defaults:
 * import { dashboardApi } from '@/api/dashboardApi';
 *
 * const constants = await dashboardApi.getConstants();
 * const entityColors = constants.find(c => c.key === 'entity_colors')?.data || {};
 * const roles = constants.find(c => c.key === 'roles')?.data || {};
 */
