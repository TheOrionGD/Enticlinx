import { 
  MOCK_USERS, 
  MOCK_NOTES, 
  MOCK_ENTITIES, 
  MOCK_AUDIT_LOGS, 
  MOCK_ICD_RESULTS 
} from './mockData';
import { 
  User, 
  ClinicalNote, 
  ExtractionResponse, 
  AuditLogResponse, 
  ICDResult,
  ApiError
} from '../types';

const LATENCY = 800;
const SIMULATE_FAILURE = false;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const api = {
  async verifyAuth(email: string): Promise<User> {
    await delay(LATENCY);
    const user = MOCK_USERS.find(u => u.email === email);
    if (!user) {
      throw { code: 'AUTH_FAILED', message: 'Invalid credentials provided.' } as ApiError;
    }
    return user;
  },

  async getNotes(): Promise<ClinicalNote[]> {
    await delay(LATENCY);
    return [...MOCK_NOTES];
  },

  async getNote(id: string): Promise<ClinicalNote> {
    await delay(LATENCY);
    const note = MOCK_NOTES.find(n => n.id === id);
    if (!note) {
      throw { code: 'NOT_FOUND', message: 'Clinical note not found.' } as ApiError;
    }
    return { ...note, entities: MOCK_ENTITIES[id] || [] };
  },

  async uploadNote(title: string, content: string): Promise<ClinicalNote> {
    await delay(LATENCY);
    const newNote: ClinicalNote = {
      id: `n${Date.now()}`,
      title,
      content,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    MOCK_NOTES.unshift(newNote);
    return newNote;
  },

  async extractNote(noteId: string): Promise<ExtractionResponse> {
    await delay(LATENCY * 2);
    
    if (SIMULATE_FAILURE) {
      throw { 
        code: "MODEL_TIMEOUT", 
        message: "Extraction service exceeded latency threshold." 
      } as ApiError;
    }

    const entities = MOCK_ENTITIES[noteId] || [
      { id: 'e_new_1', text: 'chest pain', type: 'SYMPTOM', confidence: 0.92, startIndex: 21, endIndex: 31 },
    ];

    const response: ExtractionResponse = {
      noteId,
      processedAt: new Date().toISOString(),
      latencyMs: LATENCY * 2,
      entities,
      modelVersion: "v1-mock",
      overallConfidence: 0.94
    };

    // Update note status in mock store
    const noteIndex = MOCK_NOTES.findIndex(n => n.id === noteId);
    if (noteIndex !== -1) {
      MOCK_NOTES[noteIndex].status = 'processed';
      MOCK_NOTES[noteIndex].entities = entities;
      MOCK_NOTES[noteIndex].confidence = response.overallConfidence;
      MOCK_NOTES[noteIndex].processedAt = response.processedAt;
    }

    return response;
  },

  async searchICD(query: string): Promise<ICDResult[]> {
    await delay(300);
    if (!query) return [];
    const lowerQuery = query.toLowerCase();
    return MOCK_ICD_RESULTS.filter(
      r => r.code.toLowerCase().includes(lowerQuery) || 
           r.description.toLowerCase().includes(lowerQuery)
    );
  },

  async getAuditLogs(): Promise<AuditLogResponse[]> {
    await delay(LATENCY);
    return [...MOCK_AUDIT_LOGS];
  }
};
