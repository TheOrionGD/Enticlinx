import time
from typing import Dict, Any
from utils.logger import logger
from ML_core.icd_semantic_engine import ICDSemanticEngine

class AIPipeline:
    def __init__(self):
        self.icd_engine = ICDSemanticEngine()
        logger.info("AI Pipeline initialized with ICD Semantic Engine")

    async def process_note(self, note_text: str) -> Dict[str, Any]:
        """
        Executes the deterministic clinical inference pipeline.
        Step 1: Accept text.
        Step 2: BioBERT semantic extraction.
        Step 3: HAN classification.
        Step 4: ICD-11 normalization.
        Step 5: Return structured object.
        """
        logger.info("Starting local AI pipeline inference.")

        start_time = time.time()

        try:
            # Step 1 & 2: BioBERT Semantic Extraction (mocked)
            biobert_features = self._mock_biobert_extract(note_text)

            # Step 3: HAN Classification (mocked)
            han_predictions = self._mock_han_predict(biobert_features)

            # Step 4: ICD-11 Normalization
            icd_mappings = self.icd_engine.map_term(note_text)

            end_time = time.time()
            latency = end_time - start_time

            result = {
                "success": True,
                "latency": round(latency, 3),
                "data": {
                    "entities": biobert_features.get("entities", []),
                    "predictions": han_predictions,
                    "icd_mappings": [icd_mappings] if icd_mappings else []
                }
            }

            logger.info("AI pipeline completed successfully", latency=latency)
            return result

        except Exception as e:
            logger.error("Pipeline processing failed", error=str(e))
            return {
                "success": False,
                "error": str(e),
                "latency": round(time.time() - start_time, 3)
            }

    def _mock_biobert_extract(self, text: str) -> Dict[str, Any]:
        """Mock BioBERT extraction for deterministic testing"""
        return {
            "success": True,
            "entities": [
                {
                    "text": "headache",
                    "type": "Symptom",
                    "confidence": 0.92,
                    "span": [7, 14]
                }
            ]
        }

    def _mock_han_predict(self, features: Dict[str, Any]) -> Dict[str, Any]:
        """Mock HAN prediction for deterministic testing"""
        return {
            "primary_diagnosis": "R51",
            "confidence": 0.87,
            "risk_score": "low"
        }

# Export for test imports
pipeline = AIPipeline()

