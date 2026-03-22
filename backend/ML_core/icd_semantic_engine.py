import os
import csv
import numpy as np
from sentence_transformers import SentenceTransformer
import faiss
import structlog

logger = structlog.get_logger()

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
        # Lazy load/build index

    def load_icd_codes(self):
        """Load ICD codes from CSV"""
        if not os.path.exists(self.icd_path):
            raise Exception(f"ICD CSV not found at {self.icd_path}")

        with open(self.icd_path, "r", encoding="utf-8") as f:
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
        """Build FAISS vector index for semantic search"""
        if self.model is not None:
            return  # Already built
        
        # Try to load existing index first
        if os.path.exists(self.index_path) and os.path.exists(self.embeddings_path):
            try:
                logger.info("Loading existing FAISS index")
                self.index = faiss.read_index(self.index_path)
                self.embeddings = np.load(self.embeddings_path)
                # Load model for encoding new queries
                self.model = SentenceTransformer('all-MiniLM-L6-v2')
                logger.info("FAISS index loaded successfully")
                return
            except Exception as e:
                logger.warning(f"Failed to load existing index: {e}, rebuilding...")
        
        # Build new index
        try:
            logger.info("Building new FAISS index")
            self.model = SentenceTransformer('all-MiniLM-L6-v2')

            # Create embeddings for all ICD entries
            search_texts = [entry["search_text"] for entry in self.icd_data]
            self.embeddings = self.model.encode(search_texts, convert_to_numpy=True)

            # Build FAISS index
            dimension = self.embeddings.shape[1]
            self.index = faiss.IndexFlatIP(dimension)  # Inner product (cosine similarity)

            # Normalize embeddings for cosine similarity
            faiss.normalize_L2(self.embeddings)
            self.index.add(self.embeddings)

            # Save index and embeddings
            faiss.write_index(self.index, self.index_path)
            np.save(self.embeddings_path, self.embeddings)
            
            logger.info("ICD semantic index built and saved successfully")

        except Exception as e:
            logger.error(f"Failed to build semantic index: {str(e)}")
            raise

    def map_term(self, term: str, top_k: int = 1) -> dict:
        """
        Map a medical term to ICD code using semantic search
        Returns: {"term": str, "icd_code": str, "confidence": float}
        """
        self.build_index()  # Lazy load
        if not self.model or not self.index:
            return {
                "term": term,
                "icd_code": "UNKNOWN",
                "confidence": 0.0
            }

        try:
            # Encode the input term
            term_embedding = self.model.encode([term], convert_to_numpy=True)
            faiss.normalize_L2(term_embedding)

            # Search for similar entries
            scores, indices = self.index.search(term_embedding, top_k)

            if len(indices[0]) == 0 or scores[0][0] < 0.3:  # Minimum confidence threshold
                return {
                    "term": term,
                    "icd_code": "UNKNOWN",
                    "confidence": 0.0
                }

            # Get the best match
            best_idx = indices[0][0]
            best_score = scores[0][0]
            best_entry = self.icd_data[best_idx]

            return {
                "term": term,
                "icd_code": best_entry["code"],
                "confidence": float(best_score)
            }

        except Exception as e:
            logger.error(f"Semantic mapping failed for term '{term}': {str(e)}")
            return {
                "term": term,
                "icd_code": "UNKNOWN",
                "confidence": 0.0
            }

# Global instance
icd_semantic_engine = ICDSemanticEngine()