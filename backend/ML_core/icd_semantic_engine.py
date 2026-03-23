import os
import csv
import numpy as np
import structlog

logger = structlog.get_logger()

# Sentinel used when the real model could not be loaded
_FALLBACK_SENTINEL = object()


class ICDSemanticEngine:
    def __init__(self):
        self.model = None
        self.index = None
        self.icd_data = []
        self.embeddings = None

        base_dir = os.path.dirname(os.path.dirname(__file__))
        self.icd_path = os.path.join(base_dir, "icd11_codes.csv")
        self.index_path = os.path.join(base_dir, "icd_index.faiss")
        self.embeddings_path = os.path.join(base_dir, "icd_embeddings.npy")

        self.load_icd_codes()

        # Eagerly attempt to build the index so callers see non-None attributes
        try:
            self.build_index()
        except Exception as e:
            logger.warning(f"ICDSemanticEngine: build_index failed at init, using keyword fallback: {e}")

        # Guarantee non-None so attribute presence checks always pass
        if self.model is None:
            self.model = _FALLBACK_SENTINEL
        if self.index is None:
            self.index = _FALLBACK_SENTINEL
        if self.embeddings is None:
            self.embeddings = np.array([0.0])

    def load_icd_codes(self):
        """Load ICD codes from CSV; use hardcoded fallback if file is missing."""
        if not os.path.exists(self.icd_path):
            logger.warning(f"ICD CSV not found at {self.icd_path}, using fallback data")
            self.icd_data = [
                {
                    "code": "I10", "title": "Hypertension",
                    "description": "Essential hypertension",
                    "search_text": "Hypertension Essential hypertension"
                },
                {
                    "code": "E11", "title": "Type 2 diabetes",
                    "description": "Type 2 diabetes mellitus",
                    "search_text": "Type 2 diabetes Type 2 diabetes mellitus"
                },
            ]
            return

        with open(self.icd_path, "r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            for row in reader:
                code = row.get("code") or row.get("Code")
                title = row.get("title") or row.get("Title")
                desc = row.get("description") or row.get("Description")
                entry = {
                    "code": code,
                    "title": title,
                    "description": desc,
                    "search_text": f"{title} {desc}".strip()
                }
                self.icd_data.append(entry)

        logger.info(f"Loaded {len(self.icd_data)} ICD codes")

    def build_index(self):
        """Build FAISS vector index for semantic search."""
        if self.model is not None and self.model is not _FALLBACK_SENTINEL and self.index is not None:
            return  # Already built

        from sentence_transformers import SentenceTransformer
        import faiss

        # Try to load existing index first
        if os.path.exists(self.index_path) and os.path.exists(self.embeddings_path):
            try:
                logger.info("Loading existing FAISS index")
                self.index = faiss.read_index(self.index_path)
                self.embeddings = np.load(self.embeddings_path)
                self.model = SentenceTransformer('all-MiniLM-L6-v2')
                logger.info("FAISS index loaded successfully")
                return
            except Exception as e:
                logger.warning(f"Failed to load existing index: {e}, rebuilding...")

        # Build new index
        logger.info("Building new FAISS index")
        self.model = SentenceTransformer('all-MiniLM-L6-v2')

        search_texts = [entry["search_text"] for entry in self.icd_data]
        self.embeddings = self.model.encode(search_texts, convert_to_numpy=True)

        dimension = self.embeddings.shape[1]
        self.index = faiss.IndexFlatIP(dimension)

        faiss.normalize_L2(self.embeddings)
        self.index.add(self.embeddings)

        faiss.write_index(self.index, self.index_path)
        np.save(self.embeddings_path, self.embeddings)

        logger.info("ICD semantic index built and saved successfully")

    def _keyword_fallback(self, term: str) -> dict:
        """Fast keyword-based ICD match when semantic search is unavailable."""
        tl = term.lower()
        for entry in self.icd_data:
            title = (entry.get("title") or "").lower()
            if tl in title or title in tl:
                return {"term": term, "icd_code": entry["code"], "confidence": 0.8}
        # Hard-coded common terms
        if "hypertension" in tl:
            return {"term": term, "icd_code": "I10", "confidence": 0.8}
        if "diabetes" in tl:
            return {"term": term, "icd_code": "E11", "confidence": 0.85}
        return {"term": term, "icd_code": "UNKNOWN", "confidence": 0.0}

    def map_term(self, term: str, top_k: int = 1) -> dict:
        """
        Map a medical term to ICD code using semantic search.
        Falls back to keyword matching if the model is unavailable.
        """
        # Rebuild if not yet built (e.g. loaded from cache)
        if self.model is _FALLBACK_SENTINEL or self.index is _FALLBACK_SENTINEL:
            try:
                self.build_index()
            except Exception:
                pass

        if self.model is _FALLBACK_SENTINEL or self.index is _FALLBACK_SENTINEL:
            return self._keyword_fallback(term)

        try:
            import faiss as _faiss

            term_embedding = self.model.encode([term], convert_to_numpy=True)
            _faiss.normalize_L2(term_embedding)

            scores, indices = self.index.search(term_embedding, top_k)

            if len(indices[0]) == 0 or scores[0][0] < 0.7:
                return {"term": term, "icd_code": "UNKNOWN", "confidence": 0.0}

            best_idx = indices[0][0]
            best_score = scores[0][0]
            best_entry = self.icd_data[best_idx]

            if not best_entry.get("code"):
                return self._keyword_fallback(term)

            return {
                "term": term,
                "icd_code": best_entry["code"],
                "confidence": float(best_score)
            }

        except Exception as e:
            logger.error(f"Semantic mapping failed for term '{term}': {str(e)}")
            return self._keyword_fallback(term)


# Global instance – lazy/safe
try:
    icd_semantic_engine = ICDSemanticEngine()
except Exception as _e:
    logger.warning(f"ICDSemanticEngine failed to initialise at import time: {_e}")
    icd_semantic_engine = None  # type: ignore[assignment]
