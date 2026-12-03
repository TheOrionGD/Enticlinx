import { env } from './env';

export const APP_CONFIG = {
  NAME: 'Enticlinx',
  VERSION: '1.0.0-PRO',
  /** Backend API base URL — sourced from VITE_API_URL */
  API_BASE_URL: env.apiUrl,
};

/**
 * Static role identifiers — mirrors the 'roles' document seeded in MongoDB constants.
 * Prefer useConstantsStore() for runtime/dynamic values.
 */
export const ROLES = {
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  STAFF: 'staff',
  CLINICIAN: 'doctor',
  AUDITOR: 'auditor',
  CSER: 'staff',
} as const;

/**
 * Static entity color classes — mirrors the 'entityColors' document seeded in MongoDB constants.
 * Prefer useConstantsStore() for runtime/dynamic values.
 */
export const ENTITY_COLORS: Record<string, string> = {
  PROBLEM: 'text-red-700 bg-red-50 border-red-100',
  SYMPTOM: 'text-jet-black bg-light-blue/50 border-blue-slate/20',
  MEDICATION: 'text-cool-steel bg-light-cyan border-cool-steel/30',
  PROCEDURE: 'text-blue-slate bg-light-blue/30 border-blue-slate/20',
  ANATOMY: 'text-text-secondary bg-light-cyan border-cool-steel/20',
};

/**
 * Usage in components for dynamic defaults:
 * import { useConstantsStore } from '@/store/constantsStore';
 *
 * const { entityColors, roles } = useConstantsStore();
 */

/**
 * Usage in components for dynamic defaults:
 * import { dashboardApi } from '@/api/dashboardApi';
 *
 * const constants = await dashboardApi.getConstants();
 * const entityColors = constants.find(c => c.key === 'entity_colors')?.data || {};
 * const roles = constants.find(c => c.key === 'roles')?.data || {};
 */
