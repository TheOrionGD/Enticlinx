import { create } from 'zustand';
import { ClinicalNote, ApiError, ExtractionResponse } from '../types/api.types';
import { Entity } from '../types/entity.types';
import { notesApi } from '../api';
import { extractionApi, Entity as ExtractorEntity, ExtractionResponse as ExtractorResponse } from '../api/extractionApi';
import { useToastStore } from './toastStore';

const VALID_NOTE_STATUSES = ['pending', 'processing', 'processed', 'error'] as const;

type NoteStatus = (typeof VALID_NOTE_STATUSES)[number];

const normalizeExtractorEntities = (entities: any[]): Entity[] => entities.map((entity) => {
  const text = String(entity.text ?? '');
  const startIndex = typeof entity.startIndex === 'number' ? entity.startIndex : entity.span?.[0] ?? 0;
  const endIndex = typeof entity.endIndex === 'number' ? entity.endIndex : entity.span?.[1] ?? text.length;

  return {
    id: String(entity.id ?? generateUniqueId()),
    text,
    type: (entity.type ?? 'PROBLEM') as Entity['type'],
    startIndex,
    endIndex,
    confidence: typeof entity.confidence === 'number' ? entity.confidence : 0,
    icd10Code: entity.icd10Code ?? entity.icd_code ?? undefined,
    icd10Description: entity.icd10Description ?? (entity.icd_confidence !== undefined ? String(entity.icd_confidence) : undefined),
  };
});

const normalizeClinicalNote = (raw: any): ClinicalNote => {
  const status = VALID_NOTE_STATUSES.includes(raw.status) ? raw.status : 'pending';
  const entities = Array.isArray(raw.entities) ? normalizeExtractorEntities(raw.entities) : [];
  const confidence = typeof raw.confidence === 'number' ? raw.confidence : null;

  return {
    id: String(raw.id ?? raw._id ?? ''),
    title: String(raw.title ?? ''),
    content: String(raw.content ?? ''),
    patient_name: raw.patient_name ?? raw.patientName ?? undefined,
    status: status as ClinicalNote['status'],
    entities,
    confidence,
    modelVersion: raw.modelVersion ?? raw.model_version ?? undefined,
    processedAt: raw.processedAt ?? raw.processed_at ?? null,
    latencyMs: typeof raw.latencyMs === 'number' ? raw.latencyMs : raw.latency_ms ?? null,
    created_at: String(raw.created_at ?? raw.createdAt ?? new Date().toISOString()),
    created_by: String(raw.created_by ?? raw.user_id ?? raw.userId ?? ''),
  };
};

/**
 * Generate a unique ID using crypto API with fallback
 */
const generateUniqueId = (): string => {
  // Use native crypto.randomUUID() if available (modern browsers)
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback: timestamp + random string
  return `extracted-${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
};

/**
 * Maps extraction API entity to internal Entity type
 */
const mapExtractorEntity = (entity: ExtractorEntity): Entity => ({
  id: generateUniqueId(),
  text: entity.text,
  type: entity.type as Entity['type'],
  startIndex: entity.span?.[0] ?? 0,
  endIndex: entity.span?.[1] ?? entity.text.length,
  confidence: entity.confidence,
  icd10Code: entity.icd_code,
  icd10Description: entity.icd_confidence?.toString()
});

/**
 * Maps extraction API response to internal ExtractionResponse type
 */
const mapExtractionResponse = (response: ExtractorResponse): ExtractionResponse => ({
  noteId: response.note_id,
  processedAt: response.created_at,
  latencyMs: response.latency_ms,
  entities: response.entities.map(mapExtractorEntity),
  modelVersion: response.model_version,
  overallConfidence: response.average_confidence
});

interface NoteState {
  notes: ClinicalNote[];
  currentNote: ClinicalNote | null;
  currentEntities: Entity[];
  isLoading: boolean;
  error: ApiError | null;
  fetchNotes: () => Promise<void>;
  fetchNote: (id: string) => Promise<void>;
  addNote: (title: string, content: string, patient_name?: string) => Promise<ClinicalNote>;
  uploadNoteFile: (file: File) => Promise<void>;
  processNote: (id: string) => Promise<void>;
  reviewEntity: (extractionId: string, entityIndex: number, action: 'approve' | 'reject') => Promise<void>;
  clearError: () => void;
}

export const useNoteStore = create<NoteState>((set, get) => ({
  notes: [],
  currentNote: null,
  currentEntities: [],
  isLoading: false,
  error: null,

  clearError: () => set({ error: null }),

  fetchNotes: async () => {
    set({ isLoading: true, error: null });
    try {
      const notesData = await notesApi.getNotes();
      set({ notes: Array.isArray(notesData) ? notesData.map(normalizeClinicalNote) : [] });
    } catch (err) {
      const error = err as ApiError;
      set({ error });
      useToastStore.getState().addToast({
        type: 'error',
        title: 'Failed to load notes',
        message: error.message,
      });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchNote: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const note = await notesApi.getNote(id);
      const normalized = note ? normalizeClinicalNote(note) : null;
      set({
        currentNote: normalized,
        currentEntities: normalized?.entities ?? []
      });
    } catch (err) {
      set({ error: err as ApiError });
    } finally {
      set({ isLoading: false });
    }
  },

  addNote: async (title: string, content: string, patient_name?: string) => {
    set({ isLoading: true, error: null });
    try {
      const note = await notesApi.createNote({ title, content, patient_name });
      const normalized = normalizeClinicalNote(note);
      set({ notes: [normalized, ...get().notes] });
      return normalized;
    } catch (err) {
      set({ error: err as ApiError });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  uploadNoteFile: async (file: File) => {
    set({ isLoading: true, error: null });
    try {
      const response = await extractionApi.uploadFile(file);
      if (response.success && response.data) {
        const normalized = normalizeClinicalNote(response.data);
        set({ notes: [normalized, ...get().notes] });
        useToastStore.getState().addToast({
          type: 'success',
          title: 'File Uploaded',
          message: `Case ${normalized.id} created from ${file.name}`,
        });
      }
    } catch (err) {
      const error = err as ApiError;
      set({ error });
      useToastStore.getState().addToast({
        type: 'error',
        title: 'Upload Failed',
        message: error.message,
      });
    } finally {
      set({ isLoading: false });
    }
  },

  reviewEntity: async (extractionId: string, entityIndex: number, action: 'approve' | 'reject') => {
    try {
      await extractionApi.performReview(extractionId, { action, entityIndex });
      
      // Update local state if this is the current note's extraction
      const currentNote = get().currentNote;
      // Note: we might need a better way to link extractionId to currentNote if not already there
      // For now, just show toast and let the user know it's saved.
      
      useToastStore.getState().addToast({
        type: 'success',
        title: action === 'approve' ? 'Suggestion Accepted' : 'Suggestion Rejected',
        message: 'Your feedback has been saved.',
      });
    } catch (err) {
      const error = err as ApiError;
      useToastStore.getState().addToast({
        type: 'error',
        title: 'Review Failed',
        message: error.message,
      });
    }
  },

  processNote: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const { jobId } = await extractionApi.startExtraction(id);

      // Use the built-in polling method and map to internal types
      const rawResponse = await extractionApi.pollExtraction(jobId);
      const response = mapExtractionResponse(rawResponse);

      set({
        currentEntities: response.entities,
        notes: get().notes.map(n =>
          n.id === id ? {
            ...n,
            status: 'processed',
            entities: response.entities,
            confidence: response.overallConfidence,
            modelVersion: response.modelVersion,
            processedAt: response.processedAt,
            latencyMs: response.latencyMs
          } : n
        ),
        currentNote: get().currentNote?.id === id ? {
          ...get().currentNote!,
          status: 'processed',
          entities: response.entities,
          confidence: response.overallConfidence,
          modelVersion: response.modelVersion,
          processedAt: response.processedAt,
          latencyMs: response.latencyMs
        } : get().currentNote,
        isLoading: false
      });

    } catch (err) {
      set({ error: err as ApiError, isLoading: false });
      throw err;
    }
  }
}));
