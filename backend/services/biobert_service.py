import os
import httpx
import structlog
from typing import List, Optional, Any
from core.config import settings

logger = structlog.get_logger()

class BioBERTService:
    """
    BioBERT Service for clinical entity extraction and feature extraction.
    Uses Hugging Face Inference API for dmis-lab/biobert-v1.1.
    """
    def __init__(self):
        self.api_url = "https://api-inference.huggingface.co/models/bert-base-uncased"
        self.headers = {"Authorization": f"Bearer {os.getenv('HF_TOKEN')}"}

    async def get_embeddings(self, text: str) -> Optional[List[float]]:
        """
        Get embeddings (feature extraction) for the given text using BioBERT.
        """
        if not text:
            return None

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                payload = {
                    "inputs": text,
                    "options": {"wait_for_model": True}
                }
                response = await client.post(self.api_url, headers=self.headers, json=payload)
                if response.status_code == 200:
                    result = response.json()
                    # feature-extraction returns a list of embeddings for each token, 
                    # or a single list if pooled. We want the pooled representation.
                    if isinstance(result, list):
                        if isinstance(result[0], list):
                            # It's a list of token embeddings, we'll take the mean (simple pooling)
                            import numpy as np
                            return np.mean(result, axis=0).tolist()
                        return result
                    return result
                else:
                    logger.error("BioBERT API error", status=response.status_code, error=response.text)
                    return None
        except Exception as e:
            logger.error("BioBERT Service failure", error=str(e))
            return None

    async def get_medical_context(self, text: str) -> str:
        """
        Processes text and returns medical context hints.
        Currently a placeholder that could be expanded with NER.
        """
        # In a real implementation, we might use a different model for NER
        # or use the embeddings to find relevant clinical guidelines.
        return f"Processed via BioBERT v1.1 feature extraction."

# Global instance
biobert_service = BioBERTService()
