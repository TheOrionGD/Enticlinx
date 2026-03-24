import { create } from 'zustand';
import { ClinicalNote, ApiError, ExtractionResponse } from '../types/api.types';
import { Entity } from '../types/entity.types';
import { notesApi, extractionApi } from '../api';
import { useToastStore } from './toastStore';

interface NoteState {
  notes: ClinicalNote[];
  currentNote: ClinicalNote | null;
  currentEntities: Entity[];
  isLoading: boolean;
  error: ApiError | null;
  fetchNotes: () => Promise<void>;
  fetchNote: (id: string) => Promise<void>;
  addNote: (title: string, content: string, patient_name?: string) => Promise<ClinicalNote>;
  processNote: (id: string) => Promise<void>;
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
      set({ notes: Array.isArray(notesData) ? notesData : [] });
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
      set({
        currentNote: note || null,
        currentEntities: note?.entities || []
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
      set({ notes: [note, ...get().notes] });
      return note;
    } catch (err) {
      set({ error: err as ApiError });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  processNote: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const { jobId } = await extractionApi.startExtraction(id);

      // Poll for completion
      const pollJob = async () => {
        try {
          const jobStatus = await extractionApi.getJobStatus(jobId);
          if (jobStatus.status === 'COMPLETED' && jobStatus.result) {
            const response = jobStatus.result;
            set({
              currentEntities: response.entities,
              notes: get().notes.map(n =>
                n.id === id ? {
                  ...n,
                  status: 'processed',
                  entities: response.entities,
                  confidence: response.overallConfidence,
                  processedAt: response.processedAt,
                  latencyMs: response.latencyMs
                } : n
              ),
              currentNote: get().currentNote?.id === id ? {
                ...get().currentNote!,
                status: 'processed',
                entities: response.entities,
                confidence: response.overallConfidence,
                processedAt: response.processedAt,
                latencyMs: response.latencyMs
              } : get().currentNote,
              isLoading: false
            });
          } else if (jobStatus.status === 'FAILED') {
            set({
              error: { code: 'EXTRACTION_FAILED', message: jobStatus.error || 'Extraction failed' },
              isLoading: false
            });
          } else {
            // Continue polling
            setTimeout(pollJob, 2000);
          }
        } catch (err) {
          set({ error: err as ApiError, isLoading: false });
        }
      };

      // Start polling
      setTimeout(pollJob, 2000);

    } catch (err) {
      set({ error: err as ApiError, isLoading: false });
      throw err;
    }
  }
}));
