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
    throw new Error(
      `Missing required environment variable: ${key}. ` +
        `Ensure it is set in your .env file.`
    );
  }
  return value ?? '';
}

export const env = {
  /** Backend API base URL (VITE_API_URL) */
  apiUrl: getEnvVar('VITE_API_URL', true),

  /** Firebase client-side configuration */
  firebase: {
    apiKey: getEnvVar('VITE_FIREBASE_API_KEY'),
    authDomain: getEnvVar('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: getEnvVar('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: getEnvVar('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: getEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: getEnvVar('VITE_FIREBASE_APP_ID'),
  },
} as const;
