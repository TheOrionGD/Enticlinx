"""
BioBERT Service for Enticlinx
Clinical entity extraction and feature extraction using local models.
"""

import os
import structlog
from typing import List, Optional, Any, Dict
import numpy as np

logger = structlog.get_logger()

class BioBERTService:
    """
    BioBERT Service for clinical entity extraction.
    Uses dmis-lab/biobert-base-cased-v1.1 for NER and all-MiniLM-L6-v2 for embeddings.
    Models are loaded once at startup for optimal performance.
    """
    
    _instance = None
    _initialized = False
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
        self._initialized = True
        
        # Lazy-loaded models
        self.tokenizer = None
        self.ner_model = None
        self.embedder = None
        self._loading = False
        
        logger.info("BioBERT service initializing...")
    
    async def _ensure_loaded(self):
        """Load models on first use."""
        if self.tokenizer is not None and self.embedder is not None:
            return
        
        if self._loading:
            return
        
        self._loading = True
        try:
            import asyncio
            from concurrent.futures import ThreadPoolExecutor
            
            loop = asyncio.get_event_loop()
            
            def load_models():
                try:
                    from transformers import AutoTokenizer, AutoModelForTokenClassification
                    from sentence_transformers import SentenceTransformer
                    
                    logger.info("Loading BioBERT tokenizer and NER model...")
                    tokenizer = AutoTokenizer.from_pretrained("dmis-lab/biobert-base-cased-v1.1")
                    ner_model = AutoModelForTokenClassification.from_pretrained("dmis-lab/biobert-base-cased-v1.1")
                    
                    logger.info("Loading SentenceTransformer for embeddings...")
                    embedder = SentenceTransformer("all-MiniLM-L6-v2")
                    
                    return tokenizer, ner_model, embedder
                except Exception as e:
                    logger.warning(f"Failed to load BioBERT models: {e}")
                    return None, None, None
            
            self.tokenizer, self.ner_model, self.embedder = await loop.run_in_executor(
                ThreadPoolExecutor(max_workers=1), load_models
            )
            
            if self.tokenizer and self.embedder:
                logger.info("BioBERT models loaded successfully")
            else:
                logger.warning("BioBERT models unavailable, using fallback")
                
        except Exception as e:
            logger.error(f"BioBERT model loading failed: {e}")
        finally:
            self._loading = False
    
    async def extract_entities(self, text: str) -> List[Dict[str, Any]]:
        """
        Extract clinical entities using BioBERT NER model.
        Returns list of entities with text, type, confidence, and span.
        """
        await self._ensure_loaded()
        
        if not text or not self.tokenizer or not self.ner_model:
            return self._rule_based_fallback(text)
        
        try:
            import torch
            import asyncio
            from concurrent.futures import ThreadPoolExecutor
            
            loop = asyncio.get_event_loop()
            
            def run_ner():
                inputs = self.tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
                with torch.no_grad():
                    outputs = self.ner_model(**inputs)
                
                tokens = self.tokenizer.convert_ids_to_tokens(inputs["input_ids"][0])
                predictions = outputs.logits.argmax(dim=2)[0].tolist()
                
                # Map prediction IDs to entity types
                id2label = self.ner_model.config.id2label
                
                entities = []
                current_entity = None
                
                for i, (token, pred_id) in enumerate(zip(tokens, predictions)):
                    label = id2label.get(pred_id, "O")
                    
                    if label.startswith("B-"):
                        if current_entity:
                            entities.append(current_entity)
                        entity_type = label.replace("B-", "")
                        current_entity = {
                            "text": token.replace("##", ""),
                            "type": entity_type,
                            "confidence": 0.9,
                            "span": [text.find(token.replace("##", "")), 0],
                            "source": "biobert_ner"
                        }
                    elif label.startswith("I-") and current_entity:
                        current_entity["text"] += token.replace("##", "")
                    elif label == "O" and current_entity:
                        entities.append(current_entity)
                        current_entity = None
                
                if current_entity:
                    entities.append(current_entity)
                
                return entities
            
            result = await loop.run_in_executor(ThreadPoolExecutor(max_workers=1), run_ner)
            
            # Filter and validate entities
            valid_entities = []
            for e in result:
                if e["text"] and e["type"] != "O":
                    valid_entities.append(e)
            
            if valid_entities:
                logger.info(f"BioBERT extracted {len(valid_entities)} entities")
                return valid_entities
            
        except Exception as e:
            logger.warning(f"BioBERT NER failed: {e}")
        
        return self._rule_based_fallback(text)
    
    async def get_embeddings(self, text: str) -> Optional[List[float]]:
        """
        Get sentence embeddings using SentenceTransformer.
        """
        await self._ensure_loaded()
        
        if not text:
            return None
        
        if self.embedder is None:
            return None
        
        try:
            import asyncio
            from concurrent.futures import ThreadPoolExecutor
            
            loop = asyncio.get_event_loop()
            
            def encode():
                return self.embedder.encode(text, convert_to_numpy=True).tolist()
            
            return await loop.run_in_executor(ThreadPoolExecutor(max_workers=1), encode)
        except Exception as e:
            logger.error("BioBERT embedding error", error=str(e))
            return None
    
    async def get_medical_context(self, text: str) -> str:
        """
        Processes text and returns medical context hints.
        """
        await self._ensure_loaded()
        
        if self.embedder:
            return "Processed via BioBERT v1.1 + SentenceTransformer embeddings."
        return "Processed via rule-based extraction (BioBERT unavailable)."
    
    def _rule_based_fallback(self, text: str) -> List[Dict[str, Any]]:
        """Rule-based entity extraction fallback."""
        import re
        
        entities = []
        patterns = {
            'PROBLEM': r'\b(hypertension|diabetes|cancer|tumor|disease|syndrome|disorder|depression|anxiety|insomnia)\b',
            'MEDICATION': r'\b(aspirin|ibuprofen|paracetamol|insulin|antibiotic|ssri|antidepressant)\b',
            'SYMPTOM': r'\b(pain|fever|cough|nausea|fatigue|dizziness|sleep disturbance|low mood)\b',
            'PROCEDURE': r'\b(surgery|biopsy|scan|test|examination)\b',
            'ANATOMY': r'\b(heart|lung|liver|kidney|brain|stomach|chest)\b'
        }
        
        for entity_type, pattern in patterns.items():
            for match in re.finditer(pattern, text, re.IGNORECASE):
                entities.append({
                    'text': match.group(),
                    'type': entity_type,
                    'confidence': 0.7,
                    'span': [match.start(), match.end()],
                    'source': 'rule_based_fallback'
                })
        
        return entities


# Global singleton instance
biobert_service = BioBERTService()
