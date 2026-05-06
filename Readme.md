# EntityEase

EntityEase is a hierarchical attention-based clinical entity extraction and ICD-11 classification platform built to transform unstructured clinical documentation into standardized, audit-ready healthcare intelligence.

## Overview

EntityEase bridges the gap between raw clinical narratives and structured medical ontology by combining advanced NLP and semantic search with a secure, role-aware clinical workflow.

The platform is designed to:
- Extract clinical entities from unstructured notes using a hybrid HAN + BioBERT pipeline
- Map extracted entities to ICD-11 codes using FAISS semantic retrieval
- Provide a real-time review and audit workflow with WebSocket synchronization
- Enforce native session-based RBAC and secure MongoDB-backed persistence
- Support healthcare-grade operational reliability and compliance

## Key Features

- **Hierarchical Clinical Extraction**: Uses a Hierarchical Attention Network to model document structure at the sentence and word level.
- **BioBERT Semantic Understanding**: Enhances entity recognition with biomedical embeddings tuned for clinical language.
- **ICD-11 Code Classification**: Performs semantic similarity search on over 17,000 ICD-11 categories using FAISS.
- **Session-Based Authentication**: Implements server-side sessions stored in MongoDB with HTTP-only cookies.
- **Role-Based Access Control**: Supports Admin, Clinician, Auditor, Staff, and Patient roles with fine-grained permissions.
- **Real-Time Collaboration**: Synchronizes state across roles using WebSocket-based updates.
- **Asynchronous Processing**: Keeps the UI responsive by offloading heavy extraction and semantic matching tasks to background workers.
- **Audit and Provenance**: Tracks extraction, review, and code assignment with a full audit trail.

## Architecture

EntityEase is built as a modular system with the following components:

- **Backend**: FastAPI-based API server that orchestrates note ingestion, session management, extraction, and classification.
- **Frontend**: React + Vite application providing an interactive dashboard and live workflow experience.
- **Database**: MongoDB stores sessions, clinical notes, extracted entities, user profiles, audit logs, and workflow state.
- **AI Pipeline**: Hybrid HAN + BioBERT model for entity extraction and FAISS vector search for ICD-11 mapping.
- **Realtime Layer**: WebSocket-based synchronization for live updates across user sessions.

## Project Structure

- `Backend/` - FastAPI server, routes, services, middleware, ML integration, and database utilities.
- `Frontend/` - React/Vite client application and UI components.
- `EntityEase/` - Python virtual environment for development.
- `monitoring/` - Observability tooling and configuration.
- `plans/` - Project plans and documentation assets.

## Why EntityEase

EntityEase is not a generic NLP tool. It is built specifically for clinical workflows with a focus on:
- Clinical accuracy through hierarchical document modeling
- Structured ICD-11 normalization with semantic similarity search
- Secure, session-driven access without client-side JWT exposure
- Real-time role-aware audit and review workflows

## Getting Started

### Prerequisites

- Node.js / npm
- Python 3.11+ (or compatible)
- MongoDB instance
- Optional: production-ready TLS or reverse proxy for secure deployment

### Backend Setup

1. Install Python dependencies from `Backend/pyproject.toml`.
2. Configure environment variables using `.env` or `.env.example`.
3. Start the backend server from `Backend/`.

### Frontend Setup

1. Install dependencies in `Frontend/`.
2. Configure `VITE_API_URL` in the frontend environment.
3. Run the Vite development server or build for production.

## Development Notes

- Backend authentication uses MongoDB-backed sessions stored in a secure HTTP-only cookie.
- WebSockets are exposed through `/api/v1/ws/{role}` and authenticate using the existing session cookie.
- The system favors in-process async workers over external queue dependencies for the current implementation.
- Data persistence and auditability are central to the platform, enabling healthcare-grade traceability.

## Documentation

The project is documented in `EntityEase.md`, which includes:
- Project abstract and introduction
- Problem statement and domain specification
- Technical architecture and proposed system details
- AI pipeline description and security model

## Build & Validation

The frontend already validates successfully with `npm run build` inside `Frontend/`.

## License

Specify your project license here.

---

> EntityEase is built to make clinical documentation smarter, faster, and safer by converting unstructured notes into structured, standards-based medical intelligence.
