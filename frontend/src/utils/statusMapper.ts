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
export type NoteStatus =
  | 'DRAFT'
  | 'CREATED'
  | 'PROCESSING'
  | 'AI_PROCESSED'
  | 'REVIEWED'
  | 'DOCTOR_REVIEW'
  | 'AUDIT'
  | 'FINALIZED'
  | 'APPROVED'
  | 'ERROR'
  | 'pending'
  | 'processing'
  | 'processed'
  | 'error';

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
  DRAFT: 'pending',
  CREATED: 'pending',
  PROCESSING: 'processing',
  AI_PROCESSED: 'processing',
  REVIEWED: 'processing',
  DOCTOR_REVIEW: 'processing',
  AUDIT: 'processed',
  FINALIZED: 'success',
  APPROVED: 'success',
  ERROR: 'error',
  // Legacy mappings
  pending: 'pending',
  processing: 'processing',
  processed: 'success',
  error: 'error',
} as const;

/**
 * Readonly mapping from NoteStatus to human-readable display labels
 */
export const STATUS_DISPLAY_LABELS: Readonly<Record<NoteStatus, string>> = {
  DRAFT: 'Draft',
  CREATED: 'Created',
  PROCESSING: 'Processing',
  AI_PROCESSED: 'AI Processed',
  REVIEWED: 'Reviewed',
  DOCTOR_REVIEW: 'Doctor Review',
  AUDIT: 'Audit',
  FINALIZED: 'Finalized',
  APPROVED: 'Approved',
  ERROR: 'Error',
  // Legacy labels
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
 */
export function getStatusVariant(status: NoteStatus): BadgeStatusVariant {
  return STATUS_VARIANT_MAP[status];
}

/**
 * Type guard to validate if a value is a valid NoteStatus.
 */
export function isValidNoteStatus(value: unknown): value is NoteStatus {
  if (typeof value !== 'string') {
    return false;
  }
  const validStatuses: readonly NoteStatus[] = [
    'DRAFT', 'CREATED', 'PROCESSING', 'AI_PROCESSED', 'REVIEWED', 'DOCTOR_REVIEW', 'AUDIT', 'FINALIZED', 'APPROVED', 'ERROR',
    'pending', 'processing', 'processed', 'error'
  ];
  return validStatuses.includes(value as NoteStatus);
}

/**
 * Returns a human-readable display label for a NoteStatus.
 */
export function getStatusDisplayLabel(status: NoteStatus): string {
  return STATUS_DISPLAY_LABELS[status];
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Safely gets a status variant with a fallback for invalid statuses.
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
 */
export function isErrorStatus(status: NoteStatus): boolean {
  return status === 'ERROR' || status === 'error';
}

/**
 * Checks if a NoteStatus represents a completed state.
 */
export function isCompletedStatus(status: NoteStatus): boolean {
  return status === 'APPROVED' || status === 'FINALIZED' || status === 'AUDIT' || status === 'processed' || status === 'ERROR' || status === 'error';
}

/**
 * Checks if a NoteStatus represents an in-progress state.
 */
export function isInProgressStatus(status: NoteStatus): boolean {
  return ['DRAFT', 'CREATED', 'PROCESSING', 'AI_PROCESSED', 'REVIEWED', 'DOCTOR_REVIEW', 'pending', 'processing'].includes(status);
}
