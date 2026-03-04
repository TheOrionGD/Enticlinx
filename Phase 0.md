PHASE 0 — Architectural Lock-In 
1. Problem Definition
Core Clinical Task: Extract structured medical entities from free-text clinical notes and map them to ICD-11 codes with explainable confidence scores.

Input: Unstructured clinical note (plain text, 100-2000 words)
Output: JSON containing:

List of extracted entities (diagnoses, symptoms, medications, procedures)

ICD-11 codes for each entity where applicable

Confidence scores per entity

Explanation tokens (text spans that triggered each extraction)

Mapping confidence (high/medium/low) for ICD-11 assignment

Success Criteria:

Precision ≥ 0.85 on entity extraction

Recall ≥ 0.80 on entity extraction

ICD-11 mapping accuracy ≥ 0.75

Explanation must be clinically plausible

2. Non-Functional Requirements
Performance:

P95 latency < 2 seconds (end-to-end)

P99 latency < 3 seconds

Concurrent users: 50 (initial), scalable to 200

Reliability:

Uptime: 99.5% (planned maintenance excluded)

Data durability: 99.999% for clinical notes

Backup frequency: Daily

Compliance & Security:

PHI handling: All PHI encrypted at rest (AES-256) and in transit (TLS 1.3)

Audit logging: All access to clinical notes logged with user ID, timestamp, action

Retention: Notes stored for 7 years (compliance requirement), then purged

Access control: RBAC with 4 roles (Admin, Clinician, Auditor, ReadOnly)

Data residency: EU only (GDPR compliance)

Audit trail: Immutable logs for all PHI access

Scalability:

Storage: 10GB initial, scalable to 1TB

Request volume: 1000 requests/day initial, target 10,000/day

---

### 3. DATA FLOW
```mermaid
flowchart TD

    %% Client Layer
    UB[User Browser]
    FA[Firebase Auth]
    FE[Frontend ]

    UB -->|HTTPS| FA
    FA <--> FE
    FE -->|JWT| API

    %% Backend Core
    API[API Gateway / FastAPI]
    RC[Redis Cache]
    AM[Auth Middleware]
    RH[Route Handlers]
    RL[Repository Layer]
    DB[(MongoDB: Notes, Users, Audit)]
    S3[S3 / GridFS - Large Attachments]

    API <--> RC
    API --> AM
    AM --> RH
    RH --> RL
    RL --> DB
    DB --> S3

    %% ML Pipeline
    MLS[ML Service ]
    HF[Hugging Face Model]
    ICDM[ICD-11 Mapper]

    API --> MLS
    MLS --> HF
    MLS --> ICDM

    %% External Services
    VDB[Pinecone / Weaviate ]
    ICDAPI[ICD-11 API ]

    MLS --> VDB
    ICDM --> ICDAPI
```
---

### 4.5. Security Model
Authentication:

Firebase Authentication with Google SSO

JWT tokens with 1-hour expiry

Refresh token rotation

| Role      | Notes View | Notes Create | Extract | Audit Logs | User Admin |
| --------- | ---------- | ------------ | ------- | ---------- | ---------- |
| Admin     | ✓          | ✓            | ✓       | ✓          | ✓          |
| Clinician | ✓          | ✓            | ✓       | ✗          | ✗          |
| Auditor   | ✓          | ✗            | ✗       | ✓ (read)   | ✗          |
| ReadOnly  | ✓ (own)    | ✗            | ✗       | ✗          | ✗          |

Data Protection:

Encryption at rest: MongoDB encryption, AES-256 for PHI fields

Encryption in transit: TLS 1.3

Field-level encryption for patientId and note content

Key rotation: Every 90 days

Audit trail: All PHI access logged with immutable timestamps

---

### 6. Model Shortlist
Primary Candidate: clinical-ner/bert-based family

Pros: Specialized for clinical text, good baseline performance

Cons: Larger model, higher latency

Fallback: DistilBERT variant for speed

Candidate 2: biomedical-ner/spacy model

Pros: Fast, explainable features

Cons: Lower accuracy on rare conditions

Candidate 3: Ensemble approach

Primary model + rule-based corrections

Pros: Higher accuracy, clinically grounded

Cons: Complexity in maintenance

Vector Store: Pinecone (managed) or Weaviate (self-hosted)

Purpose: Semantic search for ICD-11 matching

Dimension: 768 (BERT embeddings)

Index type: Approximate Nearest Neighbor (HNSW)

Explainability Framework:

Captum for transformer models

SHAP as fallback

Store attention weights for token-level explanations

---

### 7.Environment Matrix
| Component  | Development    | Staging                  | Production              |
| ---------- | -------------- | ------------------------ | ----------------------- |
| Frontend   | localhost:3000 | stage.entityease.com     | app.entityease.com      |
| Backend    | localhost:8000 | api.stage.entityease.com | api.entityease.com      |
| MongoDB    | Local Docker   | Atlas M10                | Atlas M30 (replica set) |
| Redis      | Local          | Elasticache              | Elasticache (cluster)   |
| Model      | TinyBERT       | Full model               | Full model + fallback   |
| Vector DB  | Local Weaviate | Pinecone dev             | Pinecone prod           |
| Monitoring | None           | Basic                    | Full (Grafana)          |
| Backups    | None           | Daily                    | Hourly + Daily          |
| Audit      | Console        | JSON logs                | Secure, immutable store |
| Auth       | Firebase test  | Firebase staging         | Firebase prod           |

---


## GATE CONDITION VERIFICATION
```
✅ Problem definition locked
✅ Non-functional requirements documented
✅ Data flow diagram complete
✅ API contract drafted (OpenAPI)
✅ Security model defined (RBAC + encryption)
✅ Model shortlist selected
✅ Environment matrix established

Phase 0 is COMPLETE.

No code written. No premature integration. The architecture is frozen.
```