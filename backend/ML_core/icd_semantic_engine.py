"""
ICD Semantic Engine for Enticlinx
Production-ready semantic search for ICD code mapping.

Features:
- FAISS vector index for fast similarity search
- sklearn fallback for cosine similarity
- Keyword-based fallback for common terms
- Lazy loading with disk caching
"""

import os
import csv
import numpy as np
import structlog
from typing import List, Dict, Any, Optional
try:
    from sklearn.metrics.pairwise import cosine_similarity
    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False

    def cosine_similarity(X, Y):
        """Pure numpy fallback for cosine similarity."""
        import numpy as np
        # Ensure input is 2D
        X = np.atleast_2d(X)
        Y = np.atleast_2d(Y)
        
        # Compute dot product
        dot_product = np.dot(X, Y.T)
        
        # Compute norms
        norm_x = np.linalg.norm(X, axis=1, keepdims=True)
        norm_y = np.linalg.norm(Y, axis=1, keepdims=True)
        
        # Avoid division by zero
        norm_x[norm_x == 0] = 1e-10
        norm_y[norm_y == 0] = 1e-10
        
        return dot_product / (norm_x * norm_y.T)

logger = structlog.get_logger()


class DummyEmbeddingModel:
    """Lightweight fallback embedding model for environments without sentence-transformers."""
    def __init__(self, dim: int = 64):
        self.dim = dim

    def encode(self, texts, convert_to_numpy=False, show_progress_bar=False):
        if isinstance(texts, str):
            texts = [texts]

        import numpy as np
        results = np.zeros((len(texts), self.dim), dtype=np.float32)
        for idx, text in enumerate(texts):
            if not text:
                continue
            seed = sum(ord(ch) for ch in text) % 1000
            results[idx] = np.array([((seed + i) % 100) / 100.0 for i in range(self.dim)], dtype=np.float32)

        return results if convert_to_numpy else results.tolist()


class ICDSemanticEngine:
    """
    Semantic search engine for ICD code mapping.
    
    Features:
    - Lazy loading of embeddings
    - FAISS index with sklearn fallback
    - Comprehensive keyword fallback
    - Graceful degradation
    """
    def __init__(self):
        self.icd_data: List[Dict[str, Any]] = []
        self._initialized = False
        self._init_failed = False
        
        # Load data (will be lazy-loaded from MongoDB on first use)
        self.keyword_mappings: Dict[str, Any] = {}
        
        # Initialize attributes to None to prevent AttributeError when init is skipped (e.g. in tests)
        self.index: Any = None
        self.model: Any = None
        self.embeddings: Optional[np.ndarray] = None
        
        base_dir = os.path.dirname(os.path.dirname(__file__))
        self.index_path = os.path.join(base_dir, "icd_index.faiss")
        self.embeddings_path = os.path.join(base_dir, "icd_embeddings.npy")
        
        # Try to build/load index, but don't fail if it doesn't work
        self._safe_initialize()
    
    def _load_icd_codes(self) -> None:
        """Load ICD codes from MongoDB, with a local CSV fallback."""
        if self.icd_data:
            return

        try:
            from database.mongodb import get_sync_db
            db = get_sync_db()
            logger.debug("Fetching ICD codes from MongoDB...")
            cursor = db.icd_codes.find({}, {"_id": 0, "code": 1, "title": 1, "description": 1, "search_text": 1})
            self.icd_data = list(cursor)
        except Exception as exc:
            logger.warning(f"Unable to load ICD codes from MongoDB: {exc}")
            self.icd_data = []

        if len(self.icd_data) < 1000:
            logger.warning(f"Only {len(self.icd_data)} ICD codes found in MongoDB. Falling back to local CSV for full dataset.")
            self.icd_data = [] # Clear incomplete data
            self._load_icd_codes_from_csv()

        # Normalize search_text for semantic search and fallbacks
        for entry in self.icd_data:
            entry["code"] = entry.get("code", "").strip()
            entry["title"] = entry.get("title", "").strip()
            entry["description"] = entry.get("description", "").strip()
            if not entry.get("search_text"):
                entry["search_text"] = " ".join(filter(None, [entry["code"], entry["title"], entry["description"]]))

        if not self.icd_data:
            logger.error("No ICD codes available from MongoDB or local CSV. ICD semantic mapping will return UNKNOWN.")

    def _load_icd_codes_from_csv(self) -> None:
        """Load ICD codes from the local ICD-11 CSV fallback file."""
        base_dir = os.path.dirname(os.path.dirname(__file__))
        csv_path = os.path.join(base_dir, "icd11_codes.csv")
        if not os.path.exists(csv_path):
            logger.warning(f"Local ICD CSV fallback not found: {csv_path}")
            return

        try:
            with open(csv_path, encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    code = (row.get("code") or row.get("Code") or "").strip()
                    title = (row.get("title") or row.get("Title") or "").strip()
                    description = (row.get("description") or row.get("Description") or "").strip()
                    if not code or not title:
                        continue
                    self.icd_data.append({
                        "code": code,
                        "title": title,
                        "description": description,
                        "search_text": " ".join(filter(None, [code, title, description]))
                    })
            logger.info(f"Loaded {len(self.icd_data)} ICD codes from local CSV fallback")
        except Exception as exc:
            logger.warning(f"Failed to load local ICD CSV fallback: {exc}")

    def _load_clinical_metadata(self) -> None:
        """Load clinical metadata (keyword mappings) from MongoDB."""
        if self.keyword_mappings:
            return

        from database.mongodb import get_sync_db
        db = get_sync_db()
        
        metadata = db.clinical_metadata.find_one({"key": "icd_keyword_mappings"})
        if metadata and "data" in metadata:
            self.keyword_mappings = metadata["data"]
            logger.debug(f"Loaded {len(self.keyword_mappings)} keyword mappings from MongoDB")
        else:
            logger.warning("Clinical metadata not found in MongoDB. Using empty mappings.")
            self.keyword_mappings = {}
    
    def _safe_initialize(self) -> None:
        """Safely initialize the semantic index without crashing."""
        try:
            self._initialize_index()
            self._initialized = True
        except Exception as e:
            logger.warning(f"ICD semantic index initialization failed: {e}")
            logger.warning("Using keyword-based fallback for ICD mapping")
            self._init_failed = True
            # Don't crash - we have keyword fallback
    
    def _initialize_index(self) -> None:
        """Initialize FAISS index or sklearn fallback."""
        # Ensure data is loaded
        self._load_icd_codes()
        self._load_clinical_metadata()

        # Try to load cached index first
        if os.path.exists(self.index_path) and os.path.exists(self.embeddings_path):
            try:
                self._load_faiss_index()
                return
            except Exception as e:
                logger.warning(f"Failed to load cached FAISS index: {e}")
        
        # Try to build new index
        self._build_faiss_index()
    
    def _load_faiss_index(self) -> None:
        """Load FAISS index from disk."""
        try:
            from utils.logger import silence_output
            with silence_output():
                import faiss
                self.index = faiss.read_index(self.index_path)
            self.embeddings = np.load(self.embeddings_path)
            self.model = self._get_embedding_model()
            logger.info("FAISS index loaded successfully")
        except (ImportError, Exception):
            logger.warning("FAISS not available or load failed, using sklearn fallback")
            self._build_sklearn_index()
    
    def _build_faiss_index(self) -> None:
        """Build new FAISS index."""
        try:
            from utils.logger import silence_output
            with silence_output():
                import faiss
                from sentence_transformers import SentenceTransformer
                
                logger.info("Building new FAISS index")
                self.model = self._get_embedding_model()
                
                # Generate embeddings in batches to avoid memory issues
                search_texts = [entry["search_text"] for entry in self.icd_data]
                raw_embeddings = self.model.encode(search_texts, convert_to_numpy=True, show_progress_bar=False)
                
                # Assert types to satisfy type checker
                emb = np.asarray(raw_embeddings, dtype=np.float32)
                self.embeddings = emb
                
                dimension = emb.shape[1]
                self.index = faiss.IndexFlatIP(dimension)
                
                # Normalize for cosine similarity
                faiss.normalize_L2(emb)
                self.index.add(emb)
                
                # Save to disk
                faiss.write_index(self.index, self.index_path)
            
            np.save(self.embeddings_path, self.embeddings)
            logger.info(f"ICD semantic index built and saved: {self.index.ntotal} vectors")
            
        except (ImportError, Exception) as e:
            logger.warning(f"FAISS index build failed: {e}")
            self._build_sklearn_index()
    
    def _build_sklearn_index(self) -> None:
        """Build sklearn-based index as FAISS fallback."""
        try:
            logger.info("Building sklearn-based index")
            self.model = self._get_embedding_model()

            search_texts = [entry["search_text"] for entry in self.icd_data]
            raw_emb = self.model.encode(search_texts, convert_to_numpy=True)
            emb = np.asarray(raw_emb, dtype=np.float32)

            # Normalize for cosine similarity
            norms = np.linalg.norm(emb, axis=1, keepdims=True)
            norms[norms == 0] = 1  # Avoid division by zero
            self.embeddings = emb / norms

            self.index = "sklearn"  # Marker for sklearn mode

            logger.info(f"Sklearn index built: {len(self.embeddings)} vectors")

        except Exception as e:
            logger.warning(f"Sklearn index build failed: {e}")
            self.model = DummyEmbeddingModel(dim=64)
            if self.icd_data:
                search_texts = [entry["search_text"] for entry in self.icd_data]
                raw_emb = self.model.encode(search_texts, convert_to_numpy=True)
                emb = np.asarray(raw_emb, dtype=np.float32)
                norms = np.linalg.norm(emb, axis=1, keepdims=True)
                norms[norms == 0] = 1
                self.embeddings = emb / norms
                self.index = "sklearn"
            else:
                self.index = None
                self.embeddings = None

    def _get_embedding_model(self):
        """Get embedding model with fallback."""
        try:
            from utils.logger import silence_output
            with silence_output():
                from sentence_transformers import SentenceTransformer
                return SentenceTransformer('all-MiniLM-L6-v2')
        except Exception as e:
            logger.warning(f"Failed to load sentence transformer: {e}")
            return DummyEmbeddingModel(dim=64)
    
    def _search_sklearn(self, query_embedding: np.ndarray, top_k: int = 5) -> tuple:
        """Perform search using cosine similarity (sklearn or numpy fallback)."""
        if self.embeddings is None:
            return [], []
            
        # Ensure self.embeddings is treated as an array for the type checker
        emb_matrix = np.asarray(self.embeddings)
        
        # Ensure query_embedding is 2D
        q_emb = query_embedding.reshape(1, -1)
        similarities = cosine_similarity(q_emb, emb_matrix)[0]  # type: ignore
        
        # Get top-k indices
        top_indices = np.argsort(similarities)[::-1][:top_k]
        scores = similarities[top_indices]
        
        return top_indices, scores
    
    def map_term(self, term: str, top_k: int = 1) -> Dict[str, Any]:
        """
        Map a medical term to ICD code using semantic search.
        
        Falls back through multiple strategies:
        1. FAISS/sklearn semantic search
        2. Keyword matching
        
        Args:
            term: Medical term to map
            top_k: Number of results to return
            
        Returns:
            Dict with term, icd_code, and confidence
        """
        # Fast keyword fallback for common terms
        keyword_result = self._keyword_fallback(term)
        if keyword_result.get("confidence", 0) > 0.8:
            return keyword_result

        semantic_results = []
        if self.index is not None and self.model is not None:
            try:
                semantic_results = self._semantic_search_multi(term, top_k)
            except Exception as e:
                logger.warning(f"Semantic search failed for '{term}': {e}")

        if semantic_results:
            best = semantic_results[0]
            return {
                "term": term,
                "icd_code": best["code"],
                "icd_title": best.get("title", ""),
                "confidence": best["confidence"]
            }

        fallback_result = self._search_icd_data(term)
        if fallback_result.get("confidence", 0) > 0:
            return fallback_result

        if keyword_result.get("confidence", 0) > 0:
            return keyword_result

        return {
            "term": term,
            "icd_code": "UNKNOWN",
            "confidence": 0.0,
            "note": "No matching ICD code found",
            "status": "failed"
        }
    
    def _semantic_search_multi(self, term: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """Perform semantic search and return multiple results."""
        try:
            if self.model is None:
                return []
                
            # Encode query
            query_embedding = self.model.encode([term], convert_to_numpy=True)
            query_embedding = np.asarray(query_embedding)

            # Normalize for cosine similarity
            norm = np.linalg.norm(query_embedding)
            if norm > 0:
                query_embedding = query_embedding / norm

            # Search
            if self.index == "sklearn" or self.index is None:
                if self.embeddings is None:
                    return []
                indices, scores = self._search_sklearn(query_embedding[0], top_k)
            else:
                import faiss
                if not hasattr(self.index, "search"):
                    return []
                faiss.normalize_L2(query_embedding)
                search_result = self.index.search(query_embedding, top_k)
                
                if isinstance(search_result, (list, tuple)):
                    if len(search_result) >= 2:
                        scores, indices = search_result[0], search_result[1]
                    else:
                        indices = search_result[0]
                        scores = []
                else:
                    # Handle potential non-tuple return or Mock objects in tests
                    try:
                        # FAISS search returns (distances, indices)
                        scores = search_result[0] if hasattr(search_result, "__getitem__") else []
                        indices = search_result[1] if hasattr(search_result, "__getitem__") else []
                    except (IndexError, TypeError):
                        scores = getattr(search_result, "distances", [])
                        indices = getattr(search_result, "labels", [])

                if hasattr(indices, "shape") and len(indices.shape) > 1:
                    indices = indices[0]
                if hasattr(scores, "shape") and len(scores.shape) > 1:
                    scores = scores[0]
                
                indices = list(indices) if indices is not None and not isinstance(indices, list) else (indices or [])
                scores = list(scores) if scores is not None and not isinstance(scores, list) else (scores or [])
            
            results = []
            for i in range(len(indices)):
                idx = indices[i]
                score = float(scores[i]) if isinstance(scores[i], (np.floating, float)) else scores[i]
                
                if idx < 0 or idx >= len(self.icd_data) or score < 0.2:
                    continue
                
                entry = self.icd_data[idx]
                results.append({
                    "code": entry["code"],
                    "title": entry["title"],
                    "description": entry.get("description", ""),
                    "confidence": min(score, 1.0)
                })
            
            return results
            
        except Exception as e:
            logger.warning(f"Multi-semantic search error: {e}")
            return []
    
    def _keyword_fallback(self, term: str) -> Dict[str, Any]:
        """
        Fast keyword-based ICD match using data from MongoDB.
        """
        # Ensure metadata is loaded
        self._load_clinical_metadata()
        
        term_lower = term.lower().strip()
        
        # Direct match
        for key, value in self.keyword_mappings.items():
            # Handle both list and tuple formats (MongoDB stores as list)
            code, conf, desc = value[0], value[1], value[2]
            
            if term_lower == key or term_lower.startswith(key + " ") or term_lower.endswith(" " + key):
                return {
                    "term": term,
                    "icd_code": code,
                    "confidence": conf
                }
        
        # Partial match
        for key, value in self.keyword_mappings.items():
            code, conf, desc = value[0], value[1], value[2]
            
            if key in term_lower:
                return {
                    "term": term,
                    "icd_code": code,
                    "confidence": conf * 0.8  # Reduce confidence for partial match
                }
        
        return {
            "term": term,
            "icd_code": "UNKNOWN",
            "confidence": 0.0,
            "status": "not_found"
        }

    def _search_icd_data(self, term: str) -> Dict[str, Any]:
        """Fallback search through ICD data when semantic metadata is unavailable."""
        query_lower = term.lower().strip()
        if not query_lower:
            return {"term": term, "icd_code": "UNKNOWN", "confidence": 0.0}

        exact_matches = []
        partial_matches = []
        for entry in self.icd_data:
            title = entry.get("title", "").lower()
            search_text = entry.get("search_text", "").lower()
            if query_lower == title or query_lower in title or query_lower in search_text:
                exact_matches.append(entry)
            elif any(word in title or word in search_text for word in query_lower.split() if word):
                partial_matches.append(entry)

        if exact_matches:
            best = exact_matches[0]
            return {
                "term": term,
                "icd_code": best["code"],
                "icd_title": best.get("title", ""),
                "confidence": 0.8
            }

        if partial_matches:
            best = partial_matches[0]
            return {
                "term": term,
                "icd_code": best["code"],
                "icd_title": best.get("title", ""),
                "confidence": 0.5
            }

        return {"term": term, "icd_code": "UNKNOWN", "confidence": 0.0}

    def search(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Search for ICD codes matching a query.
        
        Args:
            query: Search query
            limit: Maximum results
            
        Returns:
            List of matching ICD codes with scores
        """
        # Try semantic search first
        if self.index is not None and self.model is not None:
            try:
                semantic_results = self._semantic_search_multi(query, limit)
                if semantic_results:
                    return semantic_results
            except Exception as e:
                logger.warning(f"Semantic search failed, falling back to keyword: {e}")
        
        # Fall back to keyword search
        results = []
        query_lower = query.lower()
        
        for entry in self.icd_data:
            title_lower = entry.get("title", "").lower()
            desc_lower = entry.get("description", "").lower()
            
            if query_lower in title_lower or query_lower in desc_lower:
                results.append({
                    "code": entry["code"],
                    "title": entry["title"],
                    "description": entry.get("description", ""),
                    "confidence": 0.8
                })
        
        # Sort by confidence and limit
        results.sort(key=lambda x: x["confidence"], reverse=True)
        return results[:limit]


# ─────────────────────────────────────────────────────────────────────────────
# Global instance - safely initialized
# ─────────────────────────────────────────────────────────────────────────────

try:
    icd_semantic_engine = ICDSemanticEngine()
except Exception as e:
    logger.error(f"Failed to initialize ICDSemanticEngine: {e}")
    icd_semantic_engine = None  # Will use keyword-only fallback
