import { create } from 'zustand';
import { ClinicalNote, Entity, ApiError } from '../types';
import { api } from '../mocks/api';

interface NoteState {
  notes: ClinicalNote[];
  currentNote: ClinicalNote | null;
  currentEntities: Entity[];
  isLoading: boolean;
  error: ApiError | null;
  fetchNotes: () => Promise<void>;
  fetchNote: (id: string) => Promise<void>;
  addNote: (title: string, content: string) => Promise<ClinicalNote>;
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
      const notes = await api.getNotes();
      set({ notes });
    } catch (err) {
      set({ error: err as ApiError });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchNote: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const note = await api.getNote(id);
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

  addNote: async (title: string, content: string) => {
    set({ isLoading: true, error: null });
    try {
      const note = await api.uploadNote(title, content);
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
      const response = await api.extractNote(id);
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
        } : get().currentNote
      });
    } catch (err) {
      set({ error: err as ApiError });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  }
}));
