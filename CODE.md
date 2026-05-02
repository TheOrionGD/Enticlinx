 1. Backend Entry Point (`main.py`)
`Location: Backend/main.py`
```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    # System validation sequence
    await validate_env()
    await connect_to_mongo()
    await create_indexes()
    await ensure_pipeline_initialized()
    await ensure_gemini_initialized()
    logger.info("🎉 ALL SYSTEMS VALIDATED - EntityEase API READY")
    yield
    await close_mongo_connection()
app = FastAPI(title="EntityEase API", lifespan=lifespan)
app.add_middleware(RequestIDMiddleware)
app.add_middleware(RateLimiterMiddleware)
```
 2. AI Chat Service (`ai_chat_service.py`)
`Location: Backend/services/ai_chat_service.py`
```python
async def process_chat(self, message: str, user_id: str, context: dict = None):
    # 1. Medical context extraction via BioBERT
    medical_hint = await biobert_service.get_medical_context(message)
    # 2. Semantic ICD-11 suggestion retrieval
    icd_suggestions = icd_semantic_engine.search(message, limit=3)
    # 3. Enhanced prompt generation and AI response
    reply = await generate_chat_response(
        message=message,
        context={**context, "biobert_hint": medical_hint, "icd_suggestions": icd_suggestions}
    )
    await self._save_message(user_id, "assistant", reply)
    return {"reply": reply, "icd_suggestions": icd_suggestions}
```
 3. ICD Semantic Engine (`icd_semantic_engine.py`)
`Location: Backend/ML_core/icd_semantic_engine.py`
```python
def search(self, query: str, limit: int = 10):
    # Encode query and normalize for cosine similarity
    query_embedding = self.model.encode([query], convert_to_numpy=True)
    faiss.normalize_L2(query_embedding)
    # Perform vector search in FAISS index
    scores, indices = self.index.search(query_embedding, limit)
    results = []
    for i, idx in enumerate(indices[0]):
        if idx >= 0:
            results.append({
                "code": self.icd_data[idx]["code"],
                "title": self.icd_data[idx]["title"],
                "confidence": float(scores[0][i])
            })
    return results
```
 4. Authentication Middleware (`auth_middleware.py`)
`Location: Backend/middleware/auth_middleware.py`
```python
async def get_current_user(request: Request):
    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if not session_id:
        raise UnauthorizedException("Session missing")
    # Validate session and retrieve user from MongoDB
    session = await validate_session(session_id)
    user = await db.users.find_one({"_id": ObjectId(session["user_id"])})
    if not user or user.get("status") != "active":
        raise UnauthorizedException("Account inactive")
    return user
def require_role(required_role: Role):
    async def _role_checker(user: dict = Depends(get_current_user)):
        if user.get("role") != required_role.value and user.get("role") != "admin":
            raise ForbiddenException("Access denied")
        return user
    return _role_checker
```
 5. Entity Extraction Service (`extraction_service.py`)
`Location: Backend/services/extraction_service.py`
```python
async def process_extraction(note_id: str, note_text: str, job_id: str = None):
    # 1. Deterministic idempotency check (content-aware)
    content_hash = compute_content_hash(note_text, "v1.0")
    existing = await db.extractions.find_one({"content_hash": content_hash})
    if existing: return {"success": True, "data": existing}
    # 2. Execute ML pipeline and format entities
    pipeline_result = await ai_pipeline.pipeline.process_note(note_text)
    entities = format_entities(pipeline_result)
    # 3. Persist extraction and update job status
    result = await db.extractions.insert_one(extraction_data)
    if job_id:
        await atomic_transition(job_id, to_status=JobStatus.COMPLETED)
    return {"success": True, "data": extraction_data}
```
 6. Frontend Entry Point (`index.html`)
`Location: Frontend/index.html`
```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>EntityEase - Clinical AI</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/main.tsx"></script>
</body>
</html>
```
