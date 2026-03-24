/**
 * Status Mapping Utilities
 * 
 * Provides type-safe mappings between backend NoteStatus types and frontend Badge variants.
 * This module ensures consistent status display across the application.
 */

// =============================================================================
// Type Definitions
// =============================================================================

/**
 * Backend status types for notes, as defined in api.types.ts
 */
export type NoteStatus = 'pending' | 'processing' | 'processed' | 'error';

/**
 * Badge component variant types
 */
export type BadgeStatusVariant = 
  | 'pending' 
  | 'processing' 
  | 'processed' 
  | 'success' 
  | 'error' 
  | 'default';

/**
 * Type representing all valid NoteStatus string values for type narrowing
 */
export type NoteStatusString = Extract<NoteStatus, string>;

// =============================================================================
// Constants
// =============================================================================

/**
 * Readonly mapping from NoteStatus to BadgeStatusVariant
 * This constant is used by getStatusVariant() and should be used instead of
 * direct inline mappings to ensure consistency.
 */
export const STATUS_VARIANT_MAP: Readonly<Record<NoteStatus, BadgeStatusVariant>> = {
  pending: 'pending',
  processing: 'processing',
  processed: 'success',
  error: 'error',
} as const;

/**
 * Readonly mapping from NoteStatus to human-readable display labels
 */
export const STATUS_DISPLAY_LABELS: Readonly<Record<NoteStatus, string>> = {
  pending: 'Pending',
  processing: 'Processing',
  processed: 'Processed',
  error: 'Error',
} as const;

// =============================================================================
// Core Functions
// =============================================================================

/**
 * Maps a NoteStatus from the backend to the corresponding Badge variant.
 * 
 * @param status - The NoteStatus to convert
 * @returns The corresponding BadgeStatusVariant for use with the Badge component
 * 
 * @example
 * ```typescript
 * const variant = getStatusVariant('pending'); // returns 'pending'
 * const variant = getStatusVariant('processed'); // returns 'success'
 * const variant = getStatusVariant('error'); // returns 'error'
 * ```
 */
export function getStatusVariant(status: NoteStatus): BadgeStatusVariant {
  return STATUS_VARIANT_MAP[status];
}

/**
 * Type guard to validate if a value is a valid NoteStatus.
 * Useful for runtime validation of dynamic data from the backend.
 * 
 * @param value - The value to check
 * @returns True if the value is a valid NoteStatus, false otherwise
 * 
 * @example
 * ```typescript
 * if (isValidNoteStatus(someValue)) {
 *   // TypeScript narrows type to NoteStatus here
 *   const variant = getStatusVariant(someValue);
 * }
 * ```
 */
export function isValidNoteStatus(value: unknown): value is NoteStatus {
  if (typeof value !== 'string') {
    return false;
  }
  const validStatuses: readonly NoteStatus[] = ['pending', 'processing', 'processed', 'error'];
  return validStatuses.includes(value as NoteStatus);
}

/**
 * Returns a human-readable display label for a NoteStatus.
 * 
 * @param status - The NoteStatus to get a label for
 * @returns A human-readable string suitable for UI display
 * 
 * @example
 * ```typescript
 * const label = getStatusDisplayLabel('processing'); // returns 'Processing'
 * const label = getStatusDisplayLabel('pending'); // returns 'Pending'
 * ```
 */
export function getStatusDisplayLabel(status: NoteStatus): string {
  return STATUS_DISPLAY_LABELS[status];
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Safely gets a status variant with a fallback for invalid statuses.
 * Use this when you need to handle potentially invalid input gracefully.
 * 
 * @param status - The status to convert (may be invalid)
 * @param fallback - The fallback variant to use (defaults to 'default')
 * @returns The BadgeStatusVariant or fallback if status is invalid
 */
export function safeGetStatusVariant(
  status: unknown, 
  fallback: BadgeStatusVariant = 'default'
): BadgeStatusVariant {
  if (isValidNoteStatus(status)) {
    return getStatusVariant(status);
  }
  return fallback;
}

/**
 * Checks if a NoteStatus represents an error state.
 * 
 * @param status - The NoteStatus to check
 * @returns True if the status is 'error', false otherwise
 */
export function isErrorStatus(status: NoteStatus): boolean {
  return status === 'error';
}

/**
 * Checks if a NoteStatus represents a completed state.
 * A completed state is one where processing has finished (successfully or with error).
 * 
 * @param status - The NoteStatus to check
 * @returns True if the status is 'processed' or 'error', false otherwise
 */
export function isCompletedStatus(status: NoteStatus): boolean {
  return status === 'processed' || status === 'error';
}

/**
 * Checks if a NoteStatus represents an in-progress state.
 * 
 * @param status - The NoteStatus to check
 * @returns True if the status is 'pending' or 'processing', false otherwise
 */
export function isInProgressStatus(status: NoteStatus): boolean {
  return status === 'pending' || status === 'processing';
}
