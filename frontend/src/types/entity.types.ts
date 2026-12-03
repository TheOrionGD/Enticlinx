export type EntityType = 'PROBLEM' | 'SYMPTOM' | 'MEDICATION' | 'PROCEDURE' | 'ANATOMY';

export interface Entity {
  id: string;
  text: string;
  type: EntityType;
  startIndex: number;
  endIndex: number;
  confidence: number;
  icd10Code?: string;
  icd10Description?: string;
  reviewed?: boolean;
  action?: 'approve' | 'reject';
}

export interface ICDResult {
  code: string;
  description?: string;
}
