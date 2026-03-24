# EntityEase - Clinical AI Entity Extraction Platform

## ⚠️ CRITICAL SYSTEM DOCUMENTATION

**This document describes ACTUAL system behavior, not intended behavior.**

---

## 1. System Overview (Reality-Based)

### What the System Actually Is

EntityEase is a **multi-layered clinical AI platform** with two distinct execution phases:

1. **Phase 1 (Frontend Simulation)**: A deterministic React/TypeScript frontend that operates WITHOUT backend connectivity. All API calls are mocked with fixed responses. Axios is fully configured but never actually used. The frontend produces deterministic, predictable outputs regardless of backend state.

2. **Phase 2 (Full Integration)**: A FastAPI backend with MongoDB persistence, Firebase authentication, Celery worker queues, and multiple ML services (BioBERT, HAN, ICD Engine).

### Core Purpose (Observed)

- **In Phase 1**: Demonstrate UI/UX for clinical entity extraction workflows with zero backend dependencies
- **In Phase 2**: Perform actual NER (Named Entity Recognition) on clinical text, map entities to ICD-11 codes, and provide AI-powered chat insights

### Key Capabilities (Runtime-Observed)

| Capability | Phase 1 Behavior | Phase 2 Behavior |
|------------|-----------------|------------------|
| Authentication | Simulated role selection | Firebase JWT verification + MongoDB lookup |
| Entity Extraction | Mock entity lists | BioBERT/HAN pipeline with caching |
| ICD Mapping | Static code lookup | Semantic ICD-11 engine |
| Rate Limiting | Not implemented | Redis-based, fails open on Redis outage |
| Background Jobs | Not implemented | Celery with 3-retry policy |

---

## 2. Real Architecture (Not Intended Architecture)

### Actual Component Topology

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Phase 1)                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  React 18 + TypeScript + Zustand State Management       │   │
│  │  Vite Build System (Configured but unused in Phase 1)    │   │
│  │  Axios Client (Fully configured, never called)           │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                     [MOCK API LAYER]
                     mocks/api.ts ONLY
                     Direct mockData.ts access PROHIBITED
                              │
┌─────────────────────────────────────────────────────────────────┐
│                     BACKEND (Phase 2)                           │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  FastAPI Application (Lifespan-managed startup/shutdown) │   │
│  │  Middleware Stack: RequestID → RateLimit → CORS          │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│  ┌────────────────┬─────────────────┬────────────────────┐    │
│  │  REST Routes   │  WebSocket Hub  │  Celery Workers    │    │
│  │  /api/v1/*     │  /api/v1/ws/*   │  (Background Jobs) │    │
│  └────────────────┴─────────────────┴────────────────────┘    │
│                              │                                  │
│  ┌────────────────┬─────────────────┬────────────────────┐    │
│  │   MongoDB      │     Redis       │   ML Services     │    │
│  │   (Primary)    │   (Rate Limit)  │  (BioBERT/HAN)     │    │
│  └────────────────┴─────────────────┴────────────────────┘    │
│                              │                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              EXTERNAL SERVICES                           │   │
│  │  Firebase Auth  │  Gemini AI API  │  ICD-11 CSV          │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### Hidden Dependencies & Implicit Couplings

1. **Firebase Admin SDK** - Initialized at module import time in [`core/security.py:74`](Backend/core/security.py:74). If credentials are missing, the app logs a WARNING but CONTINUES running. Authentication will silently fail.

2. **MongoDB Connection** - Created on app startup via lifespan handler in [`main.py:25`](Backend/main.py:25). No connection pooling configuration exposed.

3. **Redis Rate Limiter** - Uses fail-open pattern (see Section 6: Failure Behavior).

4. **Celery Worker** - Separate process requiring explicit startup. Backend has NO mechanism to detect if Celery is running.

5. **ICD Code CSV** - Loaded synchronously on class instantiation in [`ML_core/icd_engine.py:7`](Backend/ML_core/icd_engine.py:7). 1.7MB file loaded into memory on first use.

### Where Control Actually Resides

| Component | Control Location | Notes |
|-----------|-----------------|-------|
| Auth Token | `localStorage['auth_token']` | Frontend stores, never validates JWT structure |
| Role Assignment | `MongoDB.users.role` | NOT enforced by Firebase - stored in DB only |
| Rate Limits | `Redis` | Fails open if Redis unavailable |
| Job Processing | `Celery` | Backend fires-and-forgets, no status sync |
| Extraction Cache | `MongoDB.llm_cache` | Hash-based dedup by content hash |

### Logic Fragmentation

- **User sync flow**: Firebase Token → Backend `/sync-user` → MongoDB upsert
- **Extraction flow**: REST trigger → Celery task → Worker connects to MongoDB independently
- **WebSocket auth**: Token in query params → Firebase verification → DB lookup (different path than HTTP auth)

---

## 3. Execution Flow (Truth-Based)

### HTTP Request Lifecycle

```
1. Client Request
   ↓
2. CORS Middleware ( origins from VITE_ALLOWED_ORIGINS )
   ↓
3. Rate Limiter Middleware (applied globally)
   ↓
4. Request ID Middleware (auto-generated UUID)
   ↓
5. Route Handler
   ↓
6. Auth Dependency (if protected)
   ↓
   6a. Extract Bearer token from header
   ↓
   6b. Verify Firebase JWT (thread pool)
   ↓
   6c. Lookup user in MongoDB by uid
   ↓
   6d. Validate role enum value
   ↓
7. Service Layer
   ↓
8. Database Operations (MongoDB)
   ↓
9. Response Model (SuccessResponse wrapper)
```

### Identity Flow (Detailed)

```
[Frontend] localStorage['auth_token'] = Firebase ID Token
                    ↓
[API Client] Adds header: Authorization: Bearer <token>
                    ↓
[Backend Auth Middleware]
    ├─ Extract token from "Bearer <token>"
    ├─ verify_token() → Firebase Admin SDK
    │   └─ run_in_threadpool(auth.verify_id_token)
    ├─ Manual expiration check (REDUNDANT - Firebase SDK handles this)
    └─ MongoDB lookup: db.users.find_one({uid: decoded_token.uid})
                    ↓
[User Document Returned]
    ├─ Contains: uid, email, role, name, created_at, last_login
    └─ Stored in request.state.user for route handler access
```

### Data Transformation Points

| Stage | Transformation | File Reference |
|-------|---------------|----------------|
| Note Content | String → MongoDB Document | [`models/note.py`](Backend/models/note.py) |
| Extraction | Text → Entities + Confidence + ICD | [`services/extraction_service.py:27-123`](Backend/services/extraction_service.py:27) |
| Cache Key | SHA256(content) | [`services/extraction_service.py:45`](Backend/services/extraction_service.py:45) |
| Job Result | Async dict → Structured response | [`worker/tasks.py:62-81`](Backend/worker/tasks.py:62) |
| ICD Codes | CSV Row → Dict | [`ML_core/icd_engine.py:21-25`](Backend/ML_core/icd_engine.py:21) |

### State Mutation Points

1. **Note Creation**: Inserts into `notes` collection with `extraction_status: null`
2. **Extraction Trigger**: 
   - Creates job document with `status: PENDING`
   - Updates note with `extraction_status: PENDING`
   - Celery task processes asynchronously
3. **User Sync**: Upsert into `users` with `$setOnInsert` for `created_at`
4. **Rate Limiting**: Redis `INCR` with `EXPIRE` on first request

### Flow Divergence Under Edge Conditions

| Condition | Behavior |
|-----------|----------|
| Token expired | Returns `None` from `verify_token()`, raises `UnauthorizedException` |
| User not in DB | Auth succeeds via Firebase, then raises `UnauthorizedException` |
| MongoDB down | `get_db()` returns `None`, routes return 503 |
| Redis down | Rate limiter fails OPEN (allows all requests) |
| Celery down | Extraction task raises exception, returns 500 to client |
| Long note text | Returns error at 10,000 char limit in [`extraction_service.py:31`](Backend/services/extraction_service.py:31) |

---

## 4. Source of Truth Conflicts

### Competing Data Authorities

1. **Firebase vs MongoDB**:
   - Firebase: Source of truth for authentication (email, UID)
   - MongoDB: Source of truth for roles and user metadata
   - **CONFLICT**: If Firebase token exists but user not in MongoDB → auth FAILS

2. **MongoDB vs Client State**:
   - Client may cache extraction results locally
   - Server truth is in `extractions` collection
   - **CONFLICT**: No invalidation mechanism between sources

3. **Job Status vs Note Status**:
   - `jobs.status` and `notes.extraction_status` can drift
   - Cleanup task reconciles every N minutes (not real-time)

4. **Cache vs Fresh Computation**:
   - Hash-based cache lookup in [`extraction_service.py:45-54`](Backend/services/extraction_service.py:45)
   - Same content = cached result, regardless of time elapsed

### Which Source Wins (Explicitly)

| Scenario | Winner | Mechanism |
|----------|--------|-----------|
| Role mismatch | MongoDB | DB role used, Firebase claims ignored |
| Duplicate extraction | Cache | Returns cached result |
| Stale job status | Job document | Note status updated FROM job |
| Token vs body UID | Token | Body UID validated against token UID |

### Inconsistent State Scenarios

1. **Orphaned Jobs**: Job exists with PROCESSING, worker crashed → Cleanup task marks as FAILED after 10 minutes
2. **Phantom Extractions**: Note deleted but extraction record remains (no cascade delete)
3. **Role Drift**: User role changed in DB → Existing WebSocket connections retain old role until reconnect
4. **Cache Poisoning**: Same text with different contexts returns cached entities

---

## 5. State & Consistency Model

### How State is Stored

| Data Type | Storage | TTL/Expiry |
|-----------|---------|------------|
| Users | MongoDB `users` | Permanent |
| Notes | MongoDB `notes` | Permanent |
| Extractions | MongoDB `extractions` | Permanent |
| Jobs | MongoDB `jobs` | Permanent |
| LLM Cache | MongoDB `llm_cache` | 30 days (cleanup task) |
| Rate Limits | Redis | 60 seconds |
| Session Token | Client `localStorage` | Firebase-controlled |

### Caching Behavior

```python
# extraction_service.py:39-54
existing = await db.extractions.find_one({"note_id": note_id})
if existing:
    return {"success": True, "data": existing}  # Returns EXISTING extraction

note_hash = hashlib.sha256(note_text.encode()).hexdigest()
cached = await db.llm_cache.find_one({"note_hash": note_hash})
if cached:
    return {"success": True, "data": {"entities": cached["entities"]}}  # Returns CACHED
```

### Eventual Consistency Windows

| Operation | Consistency Window | Notes |
|-----------|-------------------|-------|
| Note creation → Extraction available | Immediate (same DB) | But extraction is ASYNC |
| Extraction trigger → Job completion | 0-10+ minutes | Celery queue latency |
| User role change → Active sessions | Until reconnect | No session invalidation |
| Rate limit increment → Actual limit | < 1 second | Redis is fast |

### Synchronization Gaps

1. **No pub/sub**: Clients poll for job status
2. **No real-time updates**: WebSocket exists but not integrated with job status
3. **No cache invalidation**: LLM cache persists until 30-day cleanup

---

## 6. Failure Behavior (Critical Section)

### What Happens When Components Fail

#### Backend Fails
- **Symptom**: HTTP 503 or connection refused
- **Frontend**: Error boundary catches, displays generic error
- **Phase 1**: Never occurs (no real backend)

#### MongoDB is Slow/Unresponsive
- **Behavior**: Requests hang until timeout (10s default)
- **Auth middleware**: `get_db()` returns `None` → 503 response
- **Note**: No connection pool tuning exposed

#### Database is Inconsistent
- **Behavior**: Queries may return stale data
- **MongoDB**: `find_one()` without read concern specified
- **Result**: Dirty reads possible under concurrent write load

#### Auth Token Invalid/Expired
- **Invalid token**:
  1. `verify_token()` returns `None`
  2. Raises `UnauthorizedException("Invalid or expired Firebase token")`
  3. Client receives 401, clears `localStorage`, redirects to `/login`

- **Expired token**:
  1. Firebase SDK catches `ExpiredIdTokenError`
  2. Manual double-check in [`security.py:93-100`](Backend/core/security.py:93)
  3. Same flow as invalid token

#### External APIs Fail

| Service | Failure Mode | Recovery |
|---------|-------------|----------|
| Firebase Auth | ServiceUnavailableError → 401 | Requires admin intervention |
| Gemini AI | Not integrated (TODO in code) | N/A - GeminiService is stub |
| ICD CSV Load | Fallback to dummy codes | Partial functionality |

#### Redis Fails (Rate Limiter)
```python
# rate_limiter_service.py:81-84
except Exception as e:
    logger.error("Rate limit check failed", error=str(e))
    # Fail open - allow request if Redis is down
    return True, 0, 0  # ← EVERYTHING ALLOWED
```

#### Celery Fails
```python
# tasks.py:133-151
@celery_app.task(..., max_retries=3, ...)
def extract_entities_task(...):
    try:
        loop.run_until_complete(execute_extraction_task(...))
    except Exception as exc:
        if self.request.retries >= self.max_retries:
            # Mark job as failed AFTER all retries exhausted
            loop.run_until_complete(update_job_failed(...))
        raise self.retry(exc=exc)  # ← Celery retries 3x
```

### Silent Failures vs Explicit Failures

| Scenario | Type | Detection |
|----------|------|----------|
| Firebase uninitialized | Silent | Log warning only, continues |
| Redis down | Silent | Fails open, no error to client |
| ICD CSV missing | Silent | Uses dummy data |
| HAN model load fail | Silent | Falls back to TF-IDF |
| Cache write fail | Silent | `pass` on exception |

### False-Success Scenarios

1. **Rate limited but allowed**: Redis fail-open returns `True` on every request
2. **Stale extraction served**: Cache returns old result even if clinical context changed
3. **Job "started" but never processed**: Celery down → task exception → client thinks extraction started

---

## 7. Security & Trust Boundaries

### How Identity is Established

```
1. User authenticates via Firebase (frontend SDK)
2. Firebase returns ID Token (JWT)
3. Frontend stores token in localStorage['auth_token']
4. All API requests include: Authorization: Bearer <token>
5. Backend verifies token via Firebase Admin SDK
6. Backend looks up user in MongoDB by uid claim
7. User role from MongoDB used for authorization
```

### Where Trust is Assumed but NOT Validated

1. **Token Replay**: No token fingerprinting or rotation detection
2. **Rate Limit Bypass**: Redis failure = unlimited requests
3. **Role Assignment**: Role stored in MongoDB with NO cryptographic verification
4. **Cross-origin Trust**: CORS configured with `allow_credentials=True` and `*` methods
5. **Firebase SDK Check**: `check_revoked=False` in [`firebase_auth.py:137`](Backend/utils/firebase_auth.py:137) - revoked tokens still valid

### Token Handling Vulnerabilities

```typescript
// Frontend/client.ts:15-18
const token = localStorage.getItem('auth_token');
if (token) {
  config.headers.Authorization = `Bearer ${token}`;
}
```

- Token stored in `localStorage` (XSS vulnerable)
- No token expiration check on frontend
- No token refresh mechanism
- No secure storage option (httpOnly cookie)

### Role/Permission Propagation

| Location | Check |
|----------|-------|
| HTTP Routes | `require_role()` dependency |
| WebSocket | `authenticate_websocket()` + `check_role_permission()` |
| Frontend | `RoleGuard` component (CLIENT-SIDE ONLY) |

**CRITICAL**: Frontend role guard is CLIENT-SIDE ONLY. Backend enforces all role checks server-side. Frontend role guard provides UX only.

### Attack Surfaces Discovered

1. **Credential Storage**: Firebase credentials in environment variables → logged if misconfigured
2. **JWT Secret**: `JWT_SECRET` required but not validated for strength
3. **CORS Wildcard**: `allow_methods=["*"]` allows any method from allowed origins
4. **No CSRF Protection**: Session cookies not used, Bearer tokens vulnerable to CSRF
5. **WebSocket Token in URL**: Token appears in query string (logs, browser history)
6. **MongoDB Injection**: Direct string interpolation in some queries (mitigated by Motor async driver)

---

## 8. Hidden System Behaviors

### Implicit Defaults Overriding Explicit Logic

1. **CONFIDENCE_THRESHOLD = 0.75** ([`extraction_service.py:15`](Backend/services/extraction_service.py:15))
   - Hardcoded, not configurable via environment
   - `requires_review` flag set based on this value

2. **MAX_INPUT_LENGTH = 10000** ([`extraction_service.py:16`](Backend/services/extraction_service.py:16))
   - Hardcoded character limit
   - Silent truncation not implemented, returns error

3. **Rate limit: 10 requests/minute** ([`routes/extraction.py:18`](Backend/routes/extraction.py:18))
   - Hardcoded in route handler
   - Not configurable per user tier

4. **Celery retry: 3 attempts** ([`worker/tasks.py:126`](Backend/worker/tasks.py:126))
   - Hardcoded max retries
   - Exponential backoff: 60s → 120s → 240s

### Middleware Side-Effects

1. **RequestIDMiddleware**: Injects `X-Request-ID` header (never used downstream)
2. **RateLimiterMiddleware**: Applied to ALL routes including health checks
3. **CORS Middleware**: Parses `VITE_ALLOWED_ORIGINS` at startup, cannot be changed without restart

### Auto-Fallbacks Changing Behavior Silently

| Failure | Fallback | Behavior Change |
|---------|----------|-----------------|
| HAN model load | TF-IDF embeddings | Lower semantic accuracy |
| ICD CSV missing | Dummy codes | No real ICD mapping |
| Firebase uninitialized | Silent continue | All auth fails |
| Redis down | Allow all | Rate limiting disabled |

### Fabricated "Valid States" from Invalid Inputs

```python
# extraction_service.py:19-24
def _safe_object_id(value):
    try:
        return ObjectId(value)
    except Exception:
        return value  # ← Returns INVALID value as-is
```

- Invalid MongoDB IDs passed through as strings
- May cause unexpected behavior in queries
- No validation that returned value is valid ObjectId

---

## 9. Performance Reality

### Bottlenecks Observed

1. **ICD CSV Loading**: 1.7MB file loaded synchronously on `ICDEngine()` instantiation
2. **HAN Model Initialization**: Loads PyTorch model and FAISS index on first use
3. **MongoDB Connection**: Single connection string, no pooling config exposed
4. **Redis Health Check**: New Redis connection created per health check request

### Unnecessary Re-computation

1. **HAN Embeddings**: Recomputed if FAISS index not on disk
2. **User Lookup**: Every auth request hits MongoDB (no user cache)
3. **Token Verification**: Firebase SDK called on every request (no backend token cache)

### Redundant API Calls

1. **Health Check Cascade**: `/health` checks all services sequentially
2. **Double Auth Check**: Manual expiration check AFTER Firebase SDK check
3. **Job + Note Updates**: Both updated separately on extraction complete

### Data Over-Fetching / Under-Fetching

| Query | Issue |
|-------|-------|
| `db.notes.find({})` | Returns all fields, no projection |
| `db.users.find_one({uid})` | Fetches entire user document per request |
| ICD search | Linear scan of all codes per search |

### Latency Amplification Points

1. **WebSocket Auth**: Token verification + DB lookup + role check = ~50-100ms minimum
2. **Extraction Trigger**: REST → Celery task → Worker startup → Processing = minutes
3. **HAN Initialization**: First request triggers model load = seconds

---

## 10. Design Flaws & Systemic Risks

### Fragile Design Decisions

1. **Phase 1/2 Boundary Confusion**: Frontend structure enforces mock-only architecture but backend assumes Phase 2 operation. No runtime detection of phase.

2. **Dual Auth Paths**: HTTP auth uses `auth_middleware.py`, WebSocket uses `websocket_auth.py`. Different error handling, different user lookup paths.

3. **Fire-and-Forget Extraction**: Client told "extraction started" with no guaranteed delivery. If Celery is down, client never knows.

4. **LocalStorage Token**: No secure storage, vulnerable to XSS, no refresh mechanism.

### Tight Coupling Points

1. **Firebase ↔ MongoDB**: User existence must be in both
2. **Backend ↔ Celery**: No health correlation
3. **ML Services ↔ MongoDB**: HAN embeddings built from clinical notes at startup

### Cascading Failure Risks

```
Redis Down → Rate Limiter Fails Open → Unthrottled Requests →
  → Celery Queue Flooded → Worker Overload → Extraction Failures →
  → Note Status Stale → Client Confusion → Support Tickets
```

### Single Points of Failure

| Component | Failure Impact |
|-----------|---------------|
| MongoDB | All operations fail |
| Firebase | All authentication fails |
| Celery (for extractions) | Async jobs never process |
| Redis (for rate limits) | Limits disabled |
| ICD CSV file | ICD mapping non-functional |

### Incorrect Abstractions

1. **Response Wrapper**: `SuccessResponse` wraps everything, even errors in some paths
2. **Error Handler**: Global exception handler catches everything, but routes may raise raw exceptions
3. **Health Check**: Returns "partial" status when ANY service is unhealthy, even optional ones

---

## 11. Operational Behavior

### Production-Like Scenario Behavior

1. **Cold Start**: 
   - Backend starts → MongoDB connect → Index creation → ICD CSV load → Ready
   - First extraction request triggers HAN model load (slow)

2. **Under Load**:
   - MongoDB connection pool default (100 connections)
   - Redis used for rate limiting (fast)
   - Celery workers scale horizontally (if configured)

3. **Graceful Shutdown**:
   - Lifespan handler closes MongoDB connection
   - In-flight requests may fail
   - Celery workers continue until tasks complete (not coordinated)

### Observability Gaps

| Aspect | Current State |
|--------|---------------|
| Logging | Structured logging (structlog) implemented |
| Metrics | Prometheus metrics exposed at `/metrics` |
| Tracing | No distributed tracing |
| Alerting | No alerting configured |
| Dashboards | No metrics dashboards |

### Debugging Difficulty Zones

1. **Async Job Failures**: Celery errors logged server-side, no client notification
2. **Auth Failures**: Firebase errors logged, client gets generic 401
3. **ML Pipeline Errors**: Exceptions caught, returns empty entities, logs error
4. **WebSocket Disconnects**: No heartbeat mechanism, stale connections possible

### Deployment Assumptions vs Reality

| Assumption | Reality |
|------------|---------|
| Docker Compose starts everything | Redis, MongoDB, Celery must be running separately |
| Health check = system healthy | Partial health status possible |
| Environment variables set | .env file must exist with all VITE_* vars |
| Service accounts configured | Firebase credentials must be valid |

---

## 12. Recommendations (Actionable, Not Generic)

### Structural Fixes (Architecture Level)

1. **Implement Token Refresh Mechanism**
   ```
   - Add refresh token endpoint
   - Store refresh token in httpOnly cookie
   - Implement token rotation
   ```

2. **Fix Dual Auth Path**
   ```
   - Unify HTTP and WebSocket auth logic
   - Create shared auth service
   - Consistent error codes and handling
   ```

3. **Add Job Status Webhook/Push**
   ```
   - Don't fire-and-forget Celery tasks
   - Implement WebSocket job status updates
   - Or implement SSE for status streaming
   ```

### Reliability Improvements

1. **Celery Health Correlation**
   ```python
   # Add to health check
   celery_inspect = celery_app.control.inspect()
   active_tasks = celery_inspect.active()
   scheduled_tasks = celery_inspect.scheduled()
   ```

2. **Redis Fail-Closed (Not Open)**
   ```python
   # Change from:
   except Exception:
       return True, 0, 0  # Allow all
   
   # To:
   except Exception:
       return False, 0, 0  # Deny all (fail secure)
   ```

3. **MongoDB Connection Resilience**
   ```python
   # Add to connection:
   AsyncIOMotorClient(
       settings.MONGODB_URI,
       maxPoolSize=50,
       minPoolSize=10,
       serverSelectionTimeoutMS=5000
   )
   ```

### Data Consistency Strategies

1. **Implement Cache Invalidation**
   ```
   - Add TTL to extraction cache
   - Invalidate on note content change
   - Add version field to extractions
   ```

2. **Add Job/Note Consistency Check**
   ```
   - Periodic reconciliation task
   - Mark orphaned jobs as failed
   - Update stale note statuses
   ```

3. **Implement Soft Deletes**
   ```
   - Add deleted_at field to notes
   - Cascade soft delete to extractions
   - Query filters exclude deleted by default
   ```

### Security Hardening

1. **HTTPS Only**
   ```
   - Force HTTPS in middleware
   - Add HSTS headers
   - Validate Origin header strictly
   ```

2. **Input Validation**
   ```
   - Add request size limits
   - Validate ObjectId format before DB queries
   - Sanitize all user inputs
   ```

3. **Audit Trail**
   ```
   - Log all auth failures with IP
   - Log role changes
   - Implement tamper-evident logging
   ```

### Performance Optimizations

1. **ICD Code Indexing**
   ```python
   # Add text index for ICD search
   db.icd_codes.create_index([
       ("title", "text"),
       ("description", "text")
   ])
   ```

2. **User Session Cache**
   ```
   - Cache verified users in Redis
   - TTL: 5 minutes
   - Invalidate on role change
   ```

3. **Async ICD Loading**
   ```
   # Move ICD CSV load to startup
   # Or use lazy loading with caching
   ```

4. **Connection Pooling**
   ```
   - Configure MongoDB pool
   - Configure Redis pool
   - Use connection reuse
   ```

---

## Appendix: File Reference Map

### Critical Backend Files

| File | Purpose | Key Functions |
|------|---------|---------------|
| [`Backend/main.py`](Backend/main.py) | App bootstrap | Lifespan, middleware stack, routes |
| [`Backend/core/security.py`](Backend/core/security.py) | Firebase auth | `verify_token()` |
| [`Backend/middleware/auth_middleware.py`](Backend/middleware/auth_middleware.py) | Auth enforcement | `get_current_user()`, `require_role()` |
| [`Backend/middleware/websocket_auth.py`](Backend/middleware/websocket_auth.py) | WS auth | `authenticate_websocket()` |
| [`Backend/services/extraction_service.py`](Backend/services/extraction_service.py) | Entity extraction | `process_extraction()` |
| [`Backend/worker/tasks.py`](Backend/worker/tasks.py) | Background jobs | `extract_entities_task()` |
| [`Backend/database/mongodb.py`](Backend/database/mongodb.py) | DB connection | `get_db()` |
| [`Backend/ML_core/icd_engine.py`](Backend/ML_core/icd_engine.py) | ICD mapping | `search()`, `map_prediction()` |

### Critical Frontend Files

| File | Purpose | Notes |
|------|---------|-------|
| [`Frontend/src/api/client.ts`](Frontend/src/api/client.ts) | HTTP client | Configured but unused in Phase 1 |
| [`Frontend/src/config/env.ts`](Frontend/src/config/env.ts) | Environment | All VITE_* access point |
| [`Frontend/structure.txt`](Frontend/structure.txt) | Phase 1 spec | Mock architecture definition |

---

**Document Version**: 1.0  
**Last Updated**: 2026-03-24  
**Classification**: Internal Engineering Document
