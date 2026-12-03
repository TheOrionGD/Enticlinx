/**
 * Utils barrel export
 * 
 * Re-exports all utility functions and types from the utils module.
 * Import from this file for cleaner import statements.
 */

// Status mapping utilities
export {
  getStatusVariant,
  isValidNoteStatus,
  getStatusDisplayLabel,
  safeGetStatusVariant,
  isErrorStatus,
  isCompletedStatus,
  isInProgressStatus,
} from './statusMapper';

// Types
export type {
  NoteStatus,
  BadgeStatusVariant,
  NoteStatusString,
} from './statusMapper';

// Constants
export {
  STATUS_VARIANT_MAP,
  STATUS_DISPLAY_LABELS,
} from './statusMapper';
