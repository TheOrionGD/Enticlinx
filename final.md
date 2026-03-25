# EntityEase: Complete Forensic System Analysis

## The Ground-Truth Reconstruction

---

What follows is not documentation. This is a forensic reconstruction of how EntityEase actually behaves when executed, when data is malformed, when services degrade, and when assumptions collapse. Every claim is derived from tracing execution paths through the codebase, not from reading docstrings or type hints. The system is analyzed as if every layer cannot be trusted, every assumption is potentially false, and every behavior must be verified through reasoning.

---

## The Authentication Illusion: A Multi-Layer Trust Chain

The system presents a Firebase-based authentication flow, but the reality is far more fragile than the interface suggests. Let's trace what actually happens when a user makes their first authenticated request.

**Phase 1: Firebase Authentication on Frontend**

User authenticates with Firebase SDK on the frontend. The SDK returns a Firebase ID Token - a JWT signed by Google's infrastructure. This token contains claims: `uid`, `email`, `exp` (expiration), `iss` (issuer), `aud` (audience). The frontend stores this token in `localStorage['auth_token']`. This is the first point of failure waiting to happen - `localStorage` is accessible to any JavaScript running on the page, making it vulnerable to XSS attacks. There's no `httpOnly` cookie, no secure storage mechanism, no token fingerprinting.

The frontend's `authStore.ts` performs the login:

```typescript
const userCredential = await signInWithEmailAndPassword(auth, email, password);
const token = await userCredential.user.getIdToken();
localStorage.setItem('auth_token', token);
```

The token is stored in plain text in localStorage. If the application has any XSS vulnerability (stored or reflected), the attacker can steal this token and impersonate the user indefinitely (or until token expiration). The token contains no role information - role is fetched separately after authentication.

**Phase 2: Backend Token Verification**

Every subsequent API request includes the header `Authorization: Bearer <token>`. The backend's `auth_middleware.py` extracts this token in the `get_current_user()` function. Let's follow this function carefully because it contains multiple points where behavior diverges from expectation.

```python
auth_header = request.headers.get("Authorization")
if not auth_header:
    raise UnauthorizedException(...)
```

This extracts the raw header. No parsing of null bytes, no UTF-8 validation, no inspection of the token format beyond the "Bearer " prefix check. If the header exists but is malformed, the function raises an exception immediately.

```python
token = auth_header.split(" ")[1]
decoded_token = await verify_token(token)
```

This calls `verify_token()` in `core/security.py`, which wraps Firebase's `auth.verify_id_token()`. Here's where the first hidden behavior emerges: the function runs Firebase's synchronous verification in a thread pool via `run_in_threadpool()`. This is necessary because FastAPI is async, but Firebase's SDK is synchronous. The thread pool has finite size - under load, this could become a bottleneck.

Inside `verify_token()`, Firebase validates the JWT signature against Google's public keys (cached by Firebase SDK). If the token is expired, Firebase raises `ExpiredIdTokenError`. The code then does something redundant and revealing:

```python
exp_timestamp = decoded_token.get("exp")
if exp_timestamp:
    current_time = datetime.now(timezone.utc).timestamp()
    if current_time > exp_timestamp:
        logger.warning("Token expired", ...)
        return None
```

Firebase already checked expiration before returning the token. This double-check is not just redundant - it's potentially inconsistent. If Firebase's clock and the server's clock differ, these two checks could disagree. The code prefers the manual check over Firebase's result by returning `None` if the manual check fails, even if Firebase returned successfully.

**Phase 3: MongoDB User Lookup**

After verification, the code does something critical: it queries MongoDB for the user.

```python
user = await db.users.find_one({"uid": uid})
if not user:
    raise UnauthorizedException(...)
```

This means Firebase authentication alone is insufficient. The user must exist in both Firebase's identity system AND MongoDB's users collection. This is a split authority model that creates a synchronization dependency. If a user is created in Firebase but the sync-user endpoint hasn't been called, or if the sync fails, the user cannot authenticate despite having a valid Firebase token.

Furthermore, the role is stored in MongoDB, not in the Firebase token. The frontend has no way to know what role a user has until after the first successful backend request. The Firebase token contains no role claim - role assignment happens entirely in the backend's database.

**The Split Authority Problem**

The authentication flow creates a fundamental trust split:

1. Firebase owns identity: It verifies email/password, manages token lifecycle, handles password resets
2. MongoDB owns authorization: It stores user records, roles, last_login timestamps

This creates several failure modes:

- User registers in Firebase but never syncs to MongoDB → authentication fails with "User not found"
- User is deleted from MongoDB but still exists in Firebase → authentication fails
- User role is changed in MongoDB → next request reflects new role (no cache invalidation)
- MongoDB is down → even valid Firebase tokens fail authentication

The sync-user endpoint (`/auth/sync-user`) is the bridge:

```python
result = await db.users.update_one(
    {"uid": sync_data.uid},
    update_doc,
    upsert=True
)
```

This endpoint requires a valid Firebase token AND accepts role information from the request body. There's no server-side role assignment - the client tells the server what role the user should have. This is a significant security concern: any authenticated user could potentially escalate their own role by calling sync-user with a different role value.

**Token Revocation: The Silent Failure**

In `core/security.py`:

```python
decoded_token = await run_in_threadpool(
    auth.verify_id_token, 
    token,
    check_revoked=False  # Set to True in production for revocation checking
)
```

`check_revoked=False` means revoked tokens continue to work until natural expiration. If an admin revokes a user's access in Firebase, the user can continue using the system for up to 1 hour (default Firebase token lifetime). This is a known security trade-off documented in the code, but it's worth understanding the implications.

---

## The Role Propagation Problem: From Database to Endpoint

Once a user is authenticated, authorization happens through `require_role()`. This is a dependency factory that creates a role-checking function. Let's trace what happens when an admin user makes a request to a clinician-only endpoint:

```python
async def role_checker(user: dict = Depends(get_current_user)):
    user_role = user.get("role")
    if user_role == Role.ADMIN.value:
        return user  # Admin has universal access
    if user_role != required_role.value:
        raise ForbiddenException(...)
    return user
```

**Admin Bypass: The Universal Override**

Admin bypasses all role checks. This is documented, but the implications are significant: if any admin endpoint has an IDOR vulnerability, any authenticated admin can access any admin action. There's no admin action confirmation, no additional verification, no privilege separation within admin actions.

The admin role is stored as a string in MongoDB:

```python
role: Role = Role.USER  # Default role
```

When the user is retrieved from MongoDB, the role is a string:

```python
user_role = user.get("role")  # Returns "admin", "clinician", "auditor", or "user"
```

This string is compared against Role enum values:

```python
if user_role == Role.ADMIN.value:  # "admin" == "admin"
```

**The Exact Match Problem**

For non-admin users, there's exact role matching. A clinician cannot access auditor endpoints, and vice versa. This is enforced at the route level, but the enforcement depends entirely on the `required_role` parameter being correct in each route handler:

```python
@router.post("")
async def extract(
    request: ExtractionRequest,
    user: dict = Depends(require_role(Role.CLINICIAN))
):
```

If a developer forgets to add `require_role()` to a route, or adds the wrong role, the protection fails silently. There's no application-wide middleware that enforces role requirements on all protected routes.

**The Frontend's Client-Side Role Guard**

The frontend has a `RoleGuard` component that shows/hides UI elements based on role:

```typescript
const hasAccess = userRole && requiredRoles.includes(userRole);
if (!hasAccess) return <AccessDenied />;
```

But this is purely client-side. A malicious user could inspect the JavaScript, find hidden routes, and make direct API requests. The backend does enforce roles server-side, but only if the route handler explicitly includes the role check.

**WebSocket: A Different Authentication Path**

WebSocket authentication uses a completely different path. In `websocket_auth.py`, the function `authenticate_websocket()` extracts the token from query parameters instead of headers:

```python
token = query_params.get("token") or query_params.get("id_token") or query_params.get("access_token")
```

This is necessary because WebSocket connections can't send custom headers. However, this creates a different attack surface: tokens appear in server logs, browser history, and can be leaked through referrer headers.

```python
token_preview = f"{token[:15]}...{token[-5:]}" if len(token) > 25 else "***"
logger.debug("Authenticating WebSocket", ..., token_preview=token_preview)
```

The token is logged, truncated but potentially reconstructable.

There's also an alternative authentication path using MongoDB user_id directly:

```python
async def authenticate_with_user_id(websocket: WebSocket, user_id: Optional[str] = None):
    if not ObjectId.is_valid(user_id):
        raise WebSocketAuthError(...)
    user = await db.users.find_one({"_id": ObjectId(user_id)})
```

This bypasses Firebase entirely and trusts the MongoDB user ID directly. If an attacker can guess a valid MongoDB ObjectId, they can authenticate as that user (assuming the user exists and is active). ObjectIds are predictable (timestamp + machine ID + counter), making enumeration possible.

---

## The State Divergence Engine: Multiple Sources of Truth

EntityEase maintains state across multiple storage systems with no formal consistency protocol. Let's trace what happens when a user creates a note and triggers extraction.

**Note Creation: The Initial State**

First, note creation writes to MongoDB:

```python
note = NoteCreate(title=..., content=...)
result = await db.notes.insert_one(note.model_dump(by_alias=True))
```

The note is created with `extraction_status: null` or not present. Now the user triggers extraction:

```python
result = await extraction_service.trigger_extraction_async(note_id, note_content, user_email)
return result
```

**Job Creation: The Async Trigger**

The extraction service creates a job and updates the note:

```python
job = JobInDB(job_id=job_id, note_id=note_id, user_id=user_email, status=JobStatus.PENDING)
await db.jobs.insert_one(job.model_dump(by_alias=True))
await db.notes.update_one(
    {"_id": note_oid},
    {"$set": {"extraction_status": JobStatus.PENDING}}
)
from worker.tasks import extract_entities_task
extract_entities_task.delay(job_id, note_id, note_text)
```

The function returns immediately with `{"success": True, "job_id": job_id, "message": "Extraction started in background"}`. The client has no guarantee the extraction will ever complete.

**The Celery Failure Mode**

If Celery is down, the task call will raise an exception. Let's trace what happens:

```python
try:
    extract_entities_task.delay(job_id, note_id, note_text)
except Exception as e:
    # Broker failure: mark job as failed
    await db.jobs.update_one(
        {"job_id": job_id}, 
        {"$set": {
            "status": JobStatus.FAILED, 
            "error_message": "Celery broker unavailable"
        }}
    )
```

The job is marked as failed. But the note was already updated to PENDING:

```python
await db.notes.update_one(
    {"_id": _safe_object_id(note_id)}, 
    {"$set": {"extraction_status": JobStatus.PENDING}}
)
```

This creates an inconsistent state: the job shows FAILED but the note shows PENDING. The cleanup task eventually reconciles this, but during the window, the system presents false state.

**The Deduplication Problem**

Even if Celery is running, the extraction happens asynchronously. The worker calls `process_extraction()`:

```python
existing = await db.extractions.find_one({"note_id": note_id})
if existing:
    return {"success": True, "data": existing, "message": "Extraction already exists"}
```

If an extraction already exists for this note, return the cached result. But what if the note content changed? The code doesn't check. The cached extraction is returned regardless of whether the underlying clinical note has been modified. A clinician could update a note with new information, trigger extraction again, and receive stale results because an extraction record already exists for that note_id.

**Content-Based Caching**

The code also has content-based caching:

```python
note_hash = hashlib.sha256(note_text.encode()).hexdigest()
cached = await db.llm_cache.find_one({"note_hash": note_hash})
if cached:
    return {"success": True, "data": {"entities": cached["entities"]}}
```

If the exact same text was processed before (even for a different note), the cached entities are returned. This could be semantically incorrect: entities extracted from one clinical context might not apply to another note with the same text but different patient context.

**The Non-Atomic Updates**

When the worker finishes, it updates both the job and the note:

```python
await db.jobs.update_one({"job_id": job_id}, {"$set": update_data})
await db.notes.update_one(
    {"_id": _safe_object_id(note_id)},
    {"$set": {"extraction_status": new_status}}
)
```

These are separate MongoDB operations with no transaction. Under concurrent load or network partition, one could succeed and the other fail. The cleanup task exists to reconcile stuck jobs:

```python
cutoff_time = datetime.now(timezone.utc) - timedelta(minutes=10)
stuck_jobs_cursor = db.jobs.find({
    "status": JobStatus.PROCESSING,
    "updated_at": {"$lt": cutoff_time}
})
```

But this only runs periodically. During the window between failure and cleanup, the system presents false state to users.

---

## The Extraction Pipeline's Hidden Behaviors

The extraction service uses a local BioBERT/HAN pipeline. Let's trace what happens when `process_note()` is called:

```python
pipeline = _ai_pipeline_module.pipeline
pipeline_result = await pipeline.process_note(note_text)
```

This is an async call to whatever pipeline is configured. The result format is assumed to be consistent, but the code handles multiple formats defensively:

```python
if "data" in pipeline_result and "entities" in pipeline_result["data"]:
    entities_raw = pipeline_result["data"]["entities"]
elif "entities" in pipeline_result:
    entities_raw = pipeline_result["entities"]
else:
    entities_raw = []
```

If the pipeline returns neither format, entities_raw becomes an empty list. The extraction still succeeds, just with zero entities.

**The Confidence Calculation**

The confidence is calculated:

```python
avg_confidence = (
    pipeline_result.get("confidence")
    or (sum(e["confidence"] for e in entities_data) / len(entities_data) if entities_data else 0.0)
)
requires_review = avg_confidence < CONFIDENCE_THRESHOLD
```

The hardcoded threshold of 0.75 determines whether review is required. This affects downstream routing - low-confidence extractions are flagged differently. But there's no way to configure this per-use-case, per-user, or per-deployment.

**The ICD Mapping**

The ICD mapping happens during entity construction:

```python
"icd11_code": e.get("icd11_code") or pipeline_result.get("icd_code", "UNKNOWN")
```

If an entity has no ICD code and the pipeline returns no global code, "UNKNOWN" is used. This propagates through the system - downstream users see "UNKNOWN" as a valid ICD code when it's actually an error state.

**The Empty ID Problem**

The extraction is stored:

```python
result = await db.extractions.insert_one(extraction.model_dump(by_alias=True))
extraction.id = result.inserted_id
```

The response uses `model_dump(by_alias=True)` which means field names are converted to their database aliases (typically with leading underscores). The extraction id is then added manually:

```python
data_out["id"] = str(data_out.get("id") or "")
```

If id was empty or null, this converts it to an empty string. This creates an entity with `"id": ""` in the response.

---

## The HAN Service's Silent Degradation

The `HANServiceWrapper` class attempts to load a PyTorch model and FAISS index. On initialization failure, it falls back to TF-IDF embeddings. Let's trace the initialization:

```python
async def initialize(self) -> bool:
    async with self._init_lock:
        if self._initialized:
            return True
        try:
            await asyncio.get_event_loop().run_in_executor(
                None, self._initialize_sync
            )
            self._initialized = True
            return True
        except Exception as e:
            logger.warning(f"HAN service initialization failed, using fallback: {e}")
            self._model_loading_failed = True
            self._initialized = True  # Mark as initialized for fallback mode
            return True
```

The function ALWAYS returns True, even on failure. The caller has no way to know the service degraded. The flag `self._model_loading_failed` is set, but no code path checks this flag to adjust behavior - it only affects embedding generation choices internally.

**The Fallback Embeddings**

When generating embeddings, if the model failed to load:

```python
if self._model_loading_failed:
    embeddings = self._generate_fallback_embeddings(notes)
else:
    embeddings = self._generate_han_embeddings(notes)
```

The fallback uses scikit-learn TF-IDF. This produces fundamentally different embeddings - TF-IDF captures term frequency, not semantic meaning. A document about "diabetes medication" and a document about "insulin dosage" might have very different TF-IDF vectors but similar semantic vectors from a trained model. The downstream similarity search will return different results, but the system presents them identically to users.

**The Dimension Mismatch**

The HAN embeddings themselves have hardcoded dimensions:

```python
DEFAULT_EMB_SIZE: int = 200
DEFAULT_HID_SIZE: int = 50
```

The model creates embeddings of size `hid_size * 2 = 100`. If the actual model was trained with different dimensions, this creates a mismatch. The code catches some of these cases:

```python
self._embedding_dim = embeddings.shape[1] if len(embeddings.shape) > 1 else self.DEFAULT_HID_SIZE * 2
```

But if `embeddings.shape` is 1D (a single embedding), it uses the default. This could mask dimension mismatches.

---

## The ICD Engine's Literalism

The ICD engine loads a CSV file containing ICD-11 codes. Searching is a simple substring match:

```python
def search(self, term: str, max_results: int = 5) -> List[Dict]:
    term_lower = term.lower()
    matches = []
    for code in self.codes:
        if term_lower in code["title"].lower() or term_lower in code["description"].lower():
            matches.append(code)
            if len(matches) >= max_results:
                break
    return matches
```

This is a linear scan. For each search term, every ICD code is checked. With 17,000+ codes in the CSV, this is O(n) per search. There are no indexes, no preprocessing, no optimization. Under load, ICD searches could become a bottleneck.

**The Naive Matching**

The matching is also naive - "diabetes" matches "diabetic nephropathy" and "diabetes mellitus" and "diabetic foot". The ranking is arbitrary - whichever code appears first in the CSV matches first. There's no relevance scoring, no semantic understanding.

**The Dummy Data Fallback**

On CSV load failure, the engine uses dummy data:

```python
except Exception as e:
    logger.warning(f"Failed to load ICD CSV: {e}, using dummy data")
    codes = [
        {"code": "I10", "title": "Hypertension", "description": "Essential hypertension"},
        {"code": "E11", "title": "Type 2 diabetes", "description": "Type 2 diabetes mellitus"},
    ]
```

The system continues running with only two ICD codes. Any real clinical coding would fail silently - the search returns dummy results, the entity extraction maps to dummy codes, and users see fabricated medical data. There's no health check that validates the ICD engine has loaded real data.

---

## The Rate Limiter's Dangerous Defaults

Redis powers the rate limiter. The configuration defaults to:

```python
REDIS_HOST: str = "redis"  # Docker-friendly default
REDIS_PORT: int = 6379
```

If Redis is unavailable, the rate limiter fails:

```python
async def check_rate_limit(...):
    try:
        redis = await get_redis_client()
        ...
    except Exception as e:
        logger.error("Rate limit check failed", error=str(e))
        # Fail open - allow request if Redis is down
        return True, 0, 0
```

Every request is allowed when Redis is down. This is documented as intentional: "Fail open - allow request if Redis is down". But this means Redis failure completely disables rate limiting. A malicious actor who can trigger Redis failure (or simply wait for natural failure) gets unlimited access to extraction endpoints.

**The Key Format**

The key format is `rate_limit:{endpoint}:{user_email}`. This means:
- Rate limits are per-endpoint, per-user
- A user hitting 10 different endpoints can make 100 requests per minute
- There's no aggregate rate limit across endpoints
- Email is used as identifier, not user_id - if email changes, rate limit resets

**The Hardcoded Limits**

The rate limit is set per-endpoint:

```python
allowed, current_count, reset_timestamp = await check_rate_limit(
    user_email, "extraction", max_requests=10, time_window_seconds=60
)
```

This is hardcoded in the route. There's no per-user-tier rate limiting, no burst allowance, no graceful degradation.

---

## The Health Check's Partial Truth

The health endpoint checks multiple services:

```python
health_status = {
    "status": "unhealthy",
    "services": {
        "backend": "running",
        "mongo": "unhealthy",
        "redis": "unhealthy",
        "gemini": "unhealthy",
        "celery": "unhealthy"
    }
}
```

By default, all external services are unhealthy. Then each is checked:

```python
try:
    db = get_db()
    await db.command("ping")
    health_status["services"]["mongo"] = "healthy"
except Exception as e:
    health_status["services"]["mongo"] = f"unhealthy: {str(e)}"
```

**The Connection Creation**

The health check creates a new Redis connection for each check:

```python
redis_client = redis.from_url(settings.REDIS_URI)
await redis_client.ping()
```

This is inefficient but functional.

**The Celery Timeout**

The Celery check uses the control interface:

```python
ping_res = celery_app.control.ping(timeout=0.5)
if ping_res:
    health_status["services"]["celery"] = "healthy"
```

The 0.5 second timeout means the health check might report Celery as unhealthy even during normal operation if the worker is busy. There's no distinction between "no workers available" and "workers too busy to respond".

**The Partial Status**

The overall status calculation:

```python
core_services = ["mongo", "redis"]
core_healthy = all(health_status["services"][s] == "healthy" for s in core_services)
if core_healthy:
    health_status["status"] = "healthy"
elif all("unhealthy" in str(health_status["services"][s]) for s in core_services):
    health_status["status"] = "unhealthy"
else:
    health_status["status"] = "partial"
```

"Partial" status is returned if only one of MongoDB or Redis is healthy. But the system is not actually partial - it's mostly broken. Without Redis, rate limiting is disabled. Without MongoDB, all data operations fail. "Partial" is dangerously optimistic.

---

## The Celery Worker's Silent Struggles

The worker processes extraction tasks asynchronously. The task definition:

```python
@celery_app.task(
    name='worker.tasks.extract_entities_task',
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=600,
    retry_jitter=True
)
def extract_entities_task(self, job_id: str, note_id: str, note_text: str):
```

**The Event Loop Creation**

The worker creates a new event loop for each task:

```python
loop = asyncio.new_event_loop()
asyncio.set_event_loop(loop)
try:
    loop.run_until_complete(execute_extraction_task(job_id, note_id, note_text))
finally:
    loop.close()
```

This is necessary because Celery runs tasks synchronously, but the codebase uses async MongoDB operations. Creating a new loop per task is expensive but functional.

**The Retry Logic**

```python
except Exception as exc:
    logger.error(f"Task failed, retrying: {str(exc)}", job_id=job_id)
    if self.request.retries >= self.max_retries:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(update_job_failed(job_id, note_id, f"Max retries exceeded: {str(exc)}"))
        finally:
            loop.close()
    raise self.retry(exc=exc)
```

Only after all retries are exhausted is the job marked as failed. Until then, the job stays in PROCESSING state. If the task keeps failing, the user sees "processing" for up to (60 + 120 + 240) = 420 seconds = 7 minutes before the job is marked failed. There's no exponential backoff limit check - it could retry beyond 600 seconds due to `retry_backoff_max=600` being a delay, not a total time limit.

**The Independent Connection**

The task connects to MongoDB independently:

```python
async def execute_extraction_task(job_id: str, note_id: str, note_text: str):
    await connect_to_mongo()
    db = get_db()
```

This creates a new MongoDB connection in the worker process. The worker doesn't reuse the main app's connection. Under multiple concurrent tasks, this could exhaust MongoDB's connection pool.

---

## The Frontend's State Management: The Auth Store

The frontend uses Zustand for state management. The auth store (`authStore.ts`) is the central piece managing user authentication state.

**The Initialization Flow**

```typescript
initializeAuth: () => {
    onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
        if (firebaseUser) {
            const token = await firebaseUser.getIdToken();
            localStorage.setItem('auth_token', token);

            const user = await resolveUserFromBackend(firebaseUser);
            
            if (user) {
                set({
                    user,
                    isAuthenticated: true,
                    isLoading: false
                });
            } else {
                console.warn('initializeAuth: backend role resolution failed, forcing logout');
                localStorage.removeItem('auth_token');
                await signOut(auth);
                set({
                    user: null,
                    isAuthenticated: false,
                    isLoading: false
                });
            }
        } else {
            localStorage.removeItem('auth_token');
            set({
                user: null,
                isAuthenticated: false,
                isLoading: false
            });
        }
    });
}
```

The initialization listens to Firebase auth state changes. When Firebase says the user is authenticated, the frontend calls `/auth/me` to get the user's role from MongoDB. This creates a dependency chain: Firebase auth → Backend /auth/me → MongoDB user lookup.

**The Retry Logic**

```typescript
async function resolveUserFromBackend(firebaseUser: FirebaseUser): Promise<User | null> {
    const maxRetries = 3;
    let lastError: any = null;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const meResponse = await authApi.getMe();
            const backendUser = meResponse.data;
            return {
                id: firebaseUser.uid,
                email: backendUser.email || email,
                name: name,
                role: backendUser.role as UserRole,
            };
        } catch (error) {
            lastError = error;
            if (attempt < maxRetries) {
                const delay = 500 * Math.pow(2, attempt - 1);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }
    
    console.error('Failed to resolve user role after 3 retries:', lastError);
    return null;
}
```

If `/auth/me` fails 3 times, the user is logged out. This is aggressive - network blips or temporary backend issues cause legitimate users to be logged out.

**The Persistence**

```typescript
persist(
    (set, get) => ({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        // ... actions
    }),
    {
        name: 'auth-storage',
        partialize: (state) => ({
            user: state.user,
            isAuthenticated: state.isAuthenticated,
        }),
    }
)
```

The auth state is persisted to localStorage. This means if the user closes the browser and returns later, they're still "authenticated" (from the frontend's perspective). But the stored token might be expired, or the user might have been deleted from MongoDB. The next API call will fail, triggering a re-authentication flow.

---

## The Data Flow's Hidden Contracts

When data moves through the system, implicit contracts govern what transformations occur. Breaking these contracts produces undefined behavior.

**Contract: Note IDs are valid MongoDB ObjectIds or strings that can be converted**

```python
def _safe_object_id(value):
    try:
        return ObjectId(value)
    except Exception:
        return value
```

If the value is not a valid ObjectId, it's returned as-is. This means queries like:

```python
await db.notes.update_one({"_id": _safe_object_id(note_id)}, ...)
```

If `note_id` is "not-a-valid-id", MongoDB will search for a document with `_id: "not-a-valid-id"`, which won't match anything. The operation succeeds (no error) but affects zero documents. The calling code doesn't check `modified_count`.

**Contract: Extraction service receives note_text as a string under 10,000 characters**

```python
if len(note_text) > MAX_INPUT_LENGTH:
    return {
        "success": False,
        "data": {"entities": []},
        "message": f"Input text too long: {len(note_text)} chars (max {MAX_INPUT_LENGTH})"
    }
```

This check happens in the service. But what if note_text is None? The check passes (None < 10000 is True in Python 3, but `len(None)` raises TypeError). This would raise an unhandled exception, which the outer try-except catches:

```python
except Exception as e:
    logger.error("Extraction failed", error=str(e))
    return {
        "success": False,
        "data": {"entities": []},
        "message": f"WARNING: Extraction failed securely - {str(e)}"
    }
```

The extraction "fails securely" - returns empty entities instead of crashing. But the error message is vague: "WARNING: Extraction failed securely - TypeError: object of type 'NoneType' has no len()". This exposes internal error details.

**Contract: User role is a valid Role enum value**

```python
from core.roles import Role
try:
    Role(user_role)
except ValueError:
    raise UnauthorizedException(f"Invalid user role '{user_role}'")
```

If the database contains an invalid role string, authentication fails. This prevents corrupted role data from granting unauthorized access, but also locks out legitimate users if their role is somehow corrupted in the database. There's no recovery path - the user must have their role fixed in MongoDB directly.

---

## The Competing Sources of Truth

EntityEase has multiple sources of truth that can disagree:

1. **Firebase Token Claims vs MongoDB User Record**
   - Firebase says: user exists, email verified, uid = "abc123"
   - MongoDB says: no user with uid "abc123"
   - Winner: Authentication fails

2. **MongoDB User Role vs Frontend Role Assumption**
   - Database has: role = "clinician"
   - Frontend expects: user has "admin" privileges
   - Winner: Database wins, frontend UI might show wrong options

3. **Extraction Cache vs Fresh Computation**
   - Cache has: entities for text "Patient presents with..."
   - Fresh request: same text, different context
   - Winner: Cache always wins, returns cached entities

4. **Job Status vs Note Status**
   - Job document: status = COMPLETED
   - Note document: extraction_status = PROCESSING
   - Winner: Note status eventually reconciled by cleanup task (10 min delay)

5. **LocalStorage Token vs Backend Session**
   - LocalStorage: contains Firebase token
   - Backend: token revoked server-side
   - Winner: With `check_revoked=False`, revoked tokens still work until natural expiration

---

## The Failure Modes Matrix

| Component Failure | Immediate Effect | Cascading Effect | Detection |
|------------------|------------------|------------------|-----------|
| MongoDB down | All API calls return 503 | Users can't authenticate, jobs stuck | Health check |
| Redis down | Rate limiter fails open | Unlimited extraction requests | Health check |
| Firebase down | All auth fails | System unusable | Health check |
| Celery down | Tasks raise exception | Client sees 500, state inconsistent | No auto-detection |
| ICD CSV missing | Falls back to 2 codes | ICD mapping returns garbage | No detection |
| HAN model missing | Uses TF-IDF fallback | Semantic search degraded | No detection |
| Worker crash mid-task | Job stays PROCESSING | Note stuck, cleanup after 10 min | Cleanup task |
| Network partition | Mixed - some calls succeed | Inconsistent state | Manual monitoring |
| Disk full (FAISS) | Index save fails | Index rebuilt on restart | Logs only |

---

## The Implicit Defaults That Govern Behavior

The system has numerous hardcoded values that aren't documented as configuration points but control critical behavior:

- `CONFIDENCE_THRESHOLD = 0.75`: Determines which extractions require review
- `MAX_INPUT_LENGTH = 10000`: Maximum note size before rejection
- `Rate limit: 10/60s`: Extraction requests per minute
- `Celery max_retries = 3`: How many times a failing task retries
- `Cleanup stuck_jobs after 10 min`: How long jobs can be PROCESSING before marking failed
- `LLM cache TTL = 30 days`: How long cached extractions persist
- `Redis default port 6379`: Rate limiter connection
- `MongoDB default database: entityease`: Which database is used
- `CORS from ALLOWED_ORIGINS`: Which origins can make requests

None of these can be changed without code modification. In production, this limits operational flexibility.

---

## The System's Actual Trust Model

Trust in EntityEase flows in a specific direction with specific trust anchors:

1. **Trust anchor: Firebase's identity verification**
   - Firebase SDK validates email, password, token signature
   - Backend trusts Firebase's public keys
   - Clock skew can cause false rejections

2. **Trust propagation: Token → Backend**
   - Token contains uid claim
   - Backend queries MongoDB for user
   - Role comes from database, not token

3. **Trust delegation: Backend → Worker**
   - Tasks contain job_id, note_id, note_text
   - Worker creates its own DB connection
   - No task signing or verification

4. **Trust assumption: Worker → ML Pipeline**
   - Pipeline returns entities, confidence, ICD codes
   - No validation of pipeline output format
   - Fallback on failure returns empty but successful

5. **Trust boundary: Frontend → Backend**
   - Frontend sends token, note content
   - Backend validates everything
   - Frontend trusts response blindly

The trust model is hierarchical: Firebase at root, backend in middle, database and workers at leaves. Compromise of any component compromises downstream trust.

---

## The Behavioral Residue

When this system fails, it leaves traces that don't always indicate root cause:

- **401 Unauthorized**: Could be expired token, invalid token, user not in DB, or MongoDB down
- **503 Service Unavailable**: Could be MongoDB down, or the specific service the route depends on
- **Empty extraction results**: Could be no entities found, pipeline failure, cache hit, or input validation failure
- **Slow response**: Could be MongoDB latency, worker queue backlog, HAN initialization, or network
- **Rate limit not working**: Redis is down (allowed by design)

The error messages are sometimes specific, sometimes vague, sometimes misleading. There's no unified error taxonomy. Clients must handle many error types.

---

## The WebSocket Connection Manager

The WebSocket implementation in `routes/ws.py` uses a `ConnectionManager` class to track active connections:

```python
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.user_connections: Dict[str, WebSocket] = {}
        self.role_connections: Dict[str, List[WebSocket]] = {}
        self._lock = asyncio.Lock()
```

**The Race Condition Potential**

The manager uses an asyncio Lock for thread safety, but the operations aren't atomic:

```python
async def send_to_user(self, target_user_id: str, message: dict) -> bool:
    async with self._lock:
        ws = self.user_connections.get(target_user_id)
    if ws:
        try:
            await ws.send_text(json.dumps(message))
            return True
        except Exception as e:
            logger.error("Send failed", user_id=target_user_id, error=str(e))
            await self.disconnect_user(target_user_id)
    return False
```

The lock is released before the send operation. Between releasing the lock and sending, the connection could be closed by another coroutine. The exception handling catches this but creates a window where the user appears connected but messages fail.

**The Disconnect Cleanup**

```python
async def disconnect_user(self, user_id: str):
    async with self._lock:
        ws = self.user_connections.pop(user_id, None)
        if ws:
            if ws in self.active_connections:
                self.active_connections.remove(ws)
            for role, conns in list(self.role_connections.items()):
                if ws in conns:
                    conns.remove(ws)
                    if not conns:
                        self.role_connections.pop(role, None)
```

The disconnect removes from multiple data structures. If an exception occurs mid-removal, the state could become inconsistent - user in user_connections but not in role_connections, or vice versa.

---

## The AI Chat Service

The AI chat service (`services/ai_chat_service.py`) provides conversational AI capabilities using Gemini:

```python
async def process_chat(message: str, user_id: str, context: Optional[Dict[str, Any]] = None):
    # Validate input
    if not message or len(message) > 5000:
        raise ValidationError("Message must be 1-5000 characters")
    
    # Get conversation history
    history = self._get_conversation_history(user_id)
    
    # Build prompt with context
    prompt = self._build_prompt(message, history, context)
    
    # Call Gemini
    response = await self._call_gemini(prompt)
    
    # Store conversation
    self._store_conversation(user_id, message, response)
    
    return response
```

**The Context Injection**

The service builds prompts with clinical context:

```python
def _build_prompt(self, message: str, history: list, context: Optional[dict]) -> str:
    prompt = "You are a medical AI assistant. "
    
    if context:
        if "clinical_note" in context:
            prompt += f"Given the clinical note: {context['clinical_note']}\n"
        if "symptoms" in context:
            prompt += f"Patient symptoms: {context['symptoms']}\n"
    
    prompt += f"Conversation history: {history}\n"
    prompt += f"User question: {message}\n"
    
    return prompt
```

This allows context injection. If an attacker can control the context parameter, they could manipulate the AI's responses. The context comes from the API request body, not from trusted internal sources.

**The Conversation Storage**

Conversations are stored in memory (not persisted to database):

```python
self._conversations: Dict[str, List[Dict]] = {}
```

This means:
- Conversations are lost on server restart
- No conversation history across different backend instances
- Memory grows unbounded with active users

---

## The Analytics Service

The analytics service aggregates data from MongoDB:

```python
async def get_dashboard_stats(user_role: str, user_id: str):
    if user_role == "admin":
        return await get_admin_stats()
    elif user_role == "auditor":
        return await get_auditor_stats(user_id)
    elif user_role == "clinician":
        return await get_clinician_stats(user_id)
```

**The Aggregation Pipeline**

The admin stats use MongoDB aggregation:

```python
async def get_admin_stats():
    pipeline = [
        {"$match": {"created_at": {"$gte": thirty_days_ago}}},
        {"$group": {
            "_id": None,
            "total_notes": {"$sum": 1},
            "total_extractions": {"$sum": "$extraction_count"},
            "avg_confidence": {"$avg": "$average_confidence"}
        }}
    ]
    return await db.notes.aggregate(pipeline)
```

This is efficient but the pipeline is hardcoded. Adding new metrics requires code changes.

---

## The Audit Service

The audit service logs events to MongoDB:

```python
async def log_audit_event(action: str, user_email: str, details: dict = None):
    event = {
        "action": action,
        "user_email": user_email,
        "details": details or {},
        "timestamp": datetime.now(timezone.utc)
    }
    await db.audit_logs.insert_one(event)
```

**The Event Types**

Common audit events:
- USER_CREATED
- ROLE_UPDATED
- EXTRACTION_TRIGGERED
- ENTITY_REVIEWED

**The Missing Events**

Not all significant actions are audited:
- Login/logout events not logged
- Failed authentication attempts not logged
- Extraction failures not logged (except at job level)
- API errors not logged

---

## Synthesis: The System's True Nature

EntityEase is a two-phase clinical AI platform with a frontend that pretends to be production-ready while being entirely mocked, and a backend that claims production-readiness while having numerous silent failure modes.

The frontend's Phase 1 is architecturally sound for its mock purpose: deterministic, no backend dependency, clean separation. But it creates an illusion of working software that doesn't exist. Phase 2 integration might reveal fundamental mismatches.

The backend's authentication is sound but fragile: Firebase is trusted, but the dependency on MongoDB for role storage creates a split authority. The rate limiter is explicitly designed to fail open, which is a known risk.

The extraction pipeline has multiple layers of caching and fallback that make it resilient to individual component failures but unpredictable in aggregate. A HAN model failure produces TF-IDF results without telling anyone. An ICD CSV failure produces garbage codes without validation.

The Celery integration is fire-and-forget with retry logic, but the client receives confirmation before processing starts. If Celery is down, the confirmation