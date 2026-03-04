import { User, ClinicalNote, Entity, AuditLogResponse, ICDResult } from '../types';

export const MOCK_USERS: User[] = [
  { id: '1', name: 'Dr. Sarah Smith', email: 'sarah.smith@hospital.org', role: 'clinician' },
  { id: '2', name: 'System Admin', email: 'admin@hospital.org', role: 'admin' },
  { id: '3', name: 'Compliance Auditor', email: 'auditor@hospital.org', role: 'auditor' },
];

export const MOCK_NOTES: ClinicalNote[] = [
  { 
    id: 'n1', 
    title: 'Emergency Dept - Initial Assessment',
    content: 'Patient presents with acute chest pain and shortness of breath. History of hypertension.', 
    createdAt: '2024-03-01T10:00:00Z', 
    status: 'processed',
    confidence: 0.96
  },
  { 
    id: 'n2', 
    title: 'Follow-up Consultation',
    content: 'Prescribed Lisinopril 10mg daily for BP management.', 
    createdAt: '2024-03-02T14:30:00Z', 
    status: 'pending' 
  },
];

export const MOCK_ENTITIES: Record<string, Entity[]> = {
  'n1': [
    { id: 'e1', text: 'chest pain', type: 'SYMPTOM', confidence: 0.98, icd10Code: 'R07.9', icd10Description: 'Chest pain, unspecified', startIndex: 21, endIndex: 31 },
    { id: 'e2', text: 'shortness of breath', type: 'SYMPTOM', confidence: 0.95, icd10Code: 'R06.02', icd10Description: 'Shortness of breath', startIndex: 36, endIndex: 55 },
    { id: 'e3', text: 'hypertension', type: 'PROBLEM', confidence: 0.99, icd10Code: 'I10', icd10Description: 'Essential (primary) hypertension', startIndex: 68, endIndex: 80 },
  ]
};

export const MOCK_AUDIT_LOGS: AuditLogResponse[] = [
  { id: 'l1', action: 'USER_LOGIN', user: 'Dr. Sarah Smith', role: 'clinician', timestamp: '2024-03-03T08:00:00Z', status: 'success' },
  { id: 'l2', action: 'NOTE_CREATE', user: 'Dr. Sarah Smith', role: 'clinician', timestamp: '2024-03-03T08:15:00Z', status: 'success' },
  { id: 'l3', action: 'EXTRACTION_RUN', user: 'Dr. Sarah Smith', role: 'clinician', timestamp: '2024-03-03T08:15:05Z', status: 'success' },
  { id: 'l4', action: 'ADMIN_ACCESS', user: 'System Admin', role: 'admin', timestamp: '2024-03-03T09:00:00Z', status: 'success' },
];

export const MOCK_ICD_RESULTS: ICDResult[] = [
  { code: 'I10', description: 'Essential (primary) hypertension' },
  { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications' },
  { code: 'J45.909', description: 'Unspecified asthma, uncomplicated' },
  { code: 'M54.5', description: 'Low back pain' },
  { code: 'R07.9', description: 'Chest pain, unspecified' },
  { code: 'I21.9', description: 'Acute myocardial infarction, unspecified' },
  { code: 'I25.10', description: 'Atherosclerotic heart disease of native coronary artery without angina pectoris' },
  { code: 'Z71.3', description: 'Dietary counseling and surveillance' },
];
