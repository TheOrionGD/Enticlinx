/**
 * Centralized frontend environment configuration.
 *
 * All VITE_* variables are accessed exclusively through this module.
 * Components and services must import from here — never read
 * import.meta.env directly in feature code.
 *
 * SECURITY: Never log or expose sensitive values (API keys, secrets).
 */

function getEnvVar(key: string, required = false): string {
  const value = (import.meta.env as Record<string, string | undefined>)[key];
  if (required && !value) {
    console.warn(`Missing environment variable: ${key}. Using fallback.`);
  }
  return value ?? '';
}

export const env = {
  /** Backend API base URL (VITE_API_URL) */
  apiUrl: import.meta.env.VITE_API_URL || '/api/v1',
} as const;
