import { create } from 'zustand';
import { ClinicalNote, ApiError, ExtractionResponse } from '../types/api.types';
import { Entity } from '../types/entity.types';
import { notesApi } from '../api';
import { extractionApi, Entity as ExtractorEntity, ExtractionResponse as ExtractorResponse } from '../api/extractionApi';
import { useToastStore } from './toastStore';

const VALID_NOTE_STATUSES = ['CREATED', 'PROCESSING', 'AI_PROCESSED', 'DOCTOR_REVIEW', 'AUDIT', 'FINALIZED', 'ERROR'] as const;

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
  const status = VALID_NOTE_STATUSES.includes(raw.status?.toUpperCase()) ? raw.status.toUpperCase() : 'CREATED';
  const entities = Array.isArray(raw.entities) ? normalizeExtractorEntities(raw.entities) : [];
  const confidence = typeof raw.confidence === 'number' ? raw.confidence : null;

  return {
    id: String(raw.id ?? raw._id ?? ''),
    title: String(raw.title ?? ''),
    content: String(raw.content ?? ''),
    patient_name: raw.patient_name ?? raw.patientName ?? undefined,
    patient_metadata: raw.patient_metadata ?? raw.patientMetadata ?? null,
    status: status as ClinicalNote['status'],
    review_priority: raw.review_priority ?? 'NORMAL',

    entities,
    clinicalIntelligence: raw.clinical_intelligence ?? null,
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
  addNote: (title: string, content: string, patient_name?: string, patient_metadata?: any) => Promise<ClinicalNote>;

  uploadNoteFile: (file: File) => Promise<void>;
  processNote: (id: string) => Promise<void>;
  updateStatus: (id: string, status: string) => Promise<void>;
  lockNote: (id: string) => Promise<void>;
  unlockNote: (id: string) => Promise<void>;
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

  addNote: async (title: string, content: string, patient_name?: string, patient_metadata?: any) => {
    const tempId = `temp-${Date.now()}`;
    const optimisticNote: ClinicalNote = {
      id: tempId,
      title,
      content,
      patient_name,
      patient_metadata,
      status: 'CREATED',
      entities: [],
      clinicalIntelligence: null,
      confidence: null,
      processedAt: null,
      latencyMs: null,
      created_at: new Date().toISOString(),
      created_by: 'me',
    };

    const previousNotes = get().notes;
    set({ notes: [optimisticNote, ...previousNotes], error: null });

    try {
      const note = await notesApi.createNote({ title, content, patient_name, patient_metadata });

      const normalized = normalizeClinicalNote(note);

      // Replace optimistic note with real note
      set({ notes: get().notes.map(n => n.id === tempId ? normalized : n) });
      return normalized;
    } catch (err) {
      // Rollback
      set({ notes: previousNotes, error: err as ApiError });
      throw err;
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
    const previousEntities = get().currentEntities;
    const previousNote = get().currentNote;

    // Optimistically update local state
    set({
      currentEntities: previousEntities.map((ent, idx) => 
        idx === entityIndex ? { ...ent, reviewed: true, action } : ent
      )
    });

    try {
      await extractionApi.performReview(extractionId, { action, entityIndex });
      
      useToastStore.getState().addToast({
        type: 'success',
        title: action === 'approve' ? 'Suggestion Accepted' : 'Suggestion Rejected',
        message: 'Your feedback has been saved.',
      });
    } catch (err) {
      // Rollback
      set({ currentEntities: previousEntities, currentNote: previousNote });
      const error = err as ApiError;
      useToastStore.getState().addToast({
        type: 'error',
        title: 'Review Failed',
        message: error.message,
      });
    }
  },

  updateStatus: async (id: string, status: string) => {
    set({ isLoading: true, error: null });
    try {
      const updatedNote = await notesApi.updateStatus(id, status);
      const normalized = normalizeClinicalNote(updatedNote);
      set({
        notes: get().notes.map(n => n.id === id ? normalized : n),
        currentNote: get().currentNote?.id === id ? normalized : get().currentNote,
        isLoading: false
      });
      
      useToastStore.getState().addToast({
        type: 'success',
        title: 'Workflow Updated',
        message: `Note status transitioned to ${status.toUpperCase()}`,
      });
    } catch (err) {
      set({ error: err as ApiError, isLoading: false });
      useToastStore.getState().addToast({
        type: 'error',
        title: 'Transition Failed',
        message: (err as ApiError).message,
      });
      throw err;
    }
  },

  lockNote: async (id: string) => {
    try {
      const lockedNote = await notesApi.lockNote(id);
      const normalized = normalizeClinicalNote(lockedNote);
      set({
        currentNote: normalized,
        notes: get().notes.map(n => n.id === id ? normalized : n)
      });
    } catch (err) {
      console.error('Failed to lock note', err);
      throw err;
    }
  },

  unlockNote: async (id: string) => {
    try {
      await notesApi.unlockNote(id);
      // Refresh current note state to clear locked_by locally
      if (get().currentNote?.id === id) {
        const note = await notesApi.getNote(id);
        set({ currentNote: normalizeClinicalNote(note) });
      }
    } catch (err) {
      console.error('Failed to unlock note', err);
    }
  },

  processNote: async (id: string) => {
    set({ isLoading: true, error: null });
    const startProcessing = (note: ClinicalNote) => ({
      ...note,
      status: 'PROCESSING' as ClinicalNote['status'],
    });
    set({
      notes: get().notes.map(n => n.id === id ? startProcessing(n) : n),
      currentNote: get().currentNote?.id === id ? startProcessing(get().currentNote) : get().currentNote,
    });
    try {
      const rawResponse = await extractionApi.analyzeNote(id);
      const response = mapExtractionResponse(rawResponse);
      const updatedNote = get().currentNote?.id === id ? {
        ...get().currentNote!,
        status: 'AI_PROCESSED' as ClinicalNote['status'],
        entities: response.entities,
        clinicalIntelligence: rawResponse.clinical_intelligence,
        confidence: rawResponse.average_confidence ?? response.overallConfidence,
        modelVersion: rawResponse.model_version ?? response.modelVersion,
        processedAt: rawResponse.created_at ?? response.processedAt,
        latencyMs: rawResponse.latency_ms ?? response.latencyMs
      } : null;

      set({
        currentEntities: response.entities,
        notes: get().notes.map(n =>
          n.id === id ? {
            ...n,
            status: 'AI_PROCESSED',
            entities: response.entities,
            clinicalIntelligence: rawResponse.clinical_intelligence,
            confidence: rawResponse.average_confidence ?? response.overallConfidence,
            modelVersion: rawResponse.model_version ?? response.modelVersion,
            processedAt: rawResponse.created_at ?? response.processedAt,
            latencyMs: rawResponse.latency_ms ?? response.latencyMs
          } : n
        ),
        currentNote: updatedNote ?? get().currentNote,
        isLoading: false
      });

    } catch (err) {
      set({ error: err as ApiError, isLoading: false });
      throw err;
    }
  }
}));
