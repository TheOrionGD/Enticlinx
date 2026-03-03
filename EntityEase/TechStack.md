```
| Layer                             | Technology                | Justification                                                                                                                                          |
| --------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend                          | React.js + TypeScript     | Component-based architecture for modular, maintainable UI; TypeScript adds type safety; ideal for complex dashboards and real-time data visualization. |
| Backend API                       | FastAPI (Python)          | High-performance async framework; automatic OpenAPI documentation; seamless integration with ML pipelines and Python libraries.                        |
| Core ML Framework                 | PyTorch                   | Supports dynamic computation graphs; easy experimentation with NLP and HAN models; production-ready with TorchServe.                                   |
| NLP Models                        | Hugging Face Transformers | Access to Bio-GPT, LLaMA-3, clinical BERT variants for domain-specific language understanding and entity extraction.                                   |
| Database                          | MongoDB                   | Flexible document storage for clinical notes; hierarchical ICD-11 code representation; audit logs; schema evolution support.                           |
| Authentication                    | Firebase Auth             | Secure and scalable user management; supports role-based access and social login; easy integration with web/mobile.                                    |
| Vector Store                      | Pinecone / Weaviate       | Efficient vector similarity search for embedding-based entity linking, clinical concept retrieval, and semantic search.                                |
| Message Queue / Task Queue        | RabbitMQ / Celery         | Handles asynchronous processing of large clinical documents and background ML tasks efficiently.                                                       |
| Containerization & Orchestration  | Docker + Kubernetes       | Enables microservices architecture; scalable deployment; automated scaling and fault tolerance.                                                        |
| Monitoring & Observability        | Prometheus + Grafana      | Track system performance, model drift, and infrastructure health with real-time dashboards.                                                            |
| Explainability & Interpretability | Captum / SHAP             | Visualize attention weights and feature importance; improves clinician trust in AI-driven insights.                                                    |
```

```
We’ll build this like aerospace software, not like a weekend demo.

---

PHASE 0 — Architectural Lock-In (No Code Allowed)

Objective: Freeze decisions before anyone types `npm start`.

Outputs:
• Problem definition (Clinical NER + ICD-11 mapping + explainability)
• Non-functional requirements (latency < 2s, 99% uptime, audit logging mandatory)
• Data flow diagram (User → Frontend → API → ML → DB → Response)
• API contract draft (OpenAPI spec first)
• Security model (Firebase JWT + RBAC + encryption at rest)
• Model shortlist (max 3 candidates)
• Environment matrix (Dev / Staging / Production)

Gate condition:
No frontend. No backend. No model integration.
Only documentation and API contracts.

If this phase leaks into coding, entropy begins.

---

PHASE 1 — Interface-First Frontend (Mocked World)

Objective: Build the entire frontend against fake APIs.

Rules:
• Backend URL is mocked.
• No real database.
• No real model.
• All data comes from static JSON fixtures.

What gets built:
• Authentication flow (UI only)
• Dashboard
• Note upload UI
• Entity visualization
• ICD-11 browser interface
• Admin panel
• Explainability placeholders

Why this works:
Frontend stabilizes UX and API expectations.
Backend now has a fixed contract to satisfy.

Gate condition:
Frontend fully navigable with mock data.
No backend dependency exists.

---

PHASE 2 — Backend Skeleton (Model-Free)

Objective: Implement FastAPI backend WITHOUT ML.

Rules:
• Endpoints match OpenAPI spec exactly.
• Extraction endpoint returns deterministic fake JSON.
• MongoDB integrated.
• Firebase JWT verification working.
• Audit logging active.
• Rate limiting enabled.

What we test here:
• Auth flow
• Role permissions
• CRUD operations
• Health checks
• Logging
• Error handling

Gate condition:
Frontend connects to backend stub successfully.
System works end-to-end with fake extraction results.

Still no real model.

---

PHASE 3 — ML Integration (Controlled Intelligence)

Objective: Introduce model layer without destabilizing API.

Rules:
• Model wrapped in service layer.
• Route layer untouched.
• Extraction logic isolated.
• Async Celery for inference >1 second.
• Model warmup on startup.
• Strict output schema enforcement.

Process:

1. Load chosen Hugging Face model.
2. Benchmark latency.
3. Add batching if needed.
4. Add vector linking (Pinecone/Weaviate).
5. Add explainability via Captum or SHAP.

Critical discipline:
If model output shape changes → update service layer → NOT the route layer.

Gate condition:
Real extraction works.
API contract unchanged.
Performance benchmarks documented.

---

PHASE 4 — System Testing & Hardening

Objective: Stress and break everything deliberately.

Testing types:

Unit Tests:
• Extraction logic
• ICD mapping
• Repositories

Integration Tests:
• Upload note → Extract → Store → Retrieve

Frontend Tests:
• Component rendering
• Guards
• Error boundaries

E2E Tests:
• Full user workflow

Performance Tests:
• Concurrent extraction load
• Latency under stress

Security Tests:
• JWT tampering
• Injection attempts
• Rate-limit bypass

Compliance Review:
• Audit logs verified
• PHI encryption validated
• Access roles tested

Gate condition:
Coverage ≥ 80%
Latency acceptable
No security holes detected

Only then proceed.

---

PHASE 5 — Deployment & Observability

Objective: Make it production-grade.

Steps:
• Dockerize frontend, backend, worker
• Deploy via Kubernetes
• Configure HPA (auto-scaling)
• Set up Prometheus metrics
• Configure Grafana dashboards
• Setup centralized logging
• Enable HTTPS
• Lock CORS
• Environment variables via secrets
• Enable health probes

Post-deploy validation:
• Smoke test
• Load test in staging
• Rollback strategy documented

Gate condition:
System stable under real load.
Monitoring active.
Alerts configured.

---

```