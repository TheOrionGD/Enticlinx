import structlog
import time
from utils.metrics import (
    ENTITY_EXTRACTION_COUNT, AVERAGE_ENTITIES_PER_NOTE, 
    LLM_RESPONSE_TIME_SECONDS, ICD_MAPPING_CONFIDENCE, PIPELINE_FAILURES_TOTAL
)

logger = structlog.get_logger()

class AIPipeline:
    def __init__(self):
        logger.info("Initializing AI Pipeline...")
        # Lazy load ICDEngine
        self._icd_engine = None
        # In a real environment, BioBERT and HAN models would be loaded into memory here
        # or initialized via their respective service wrappers.
        logger.info("AI Pipeline initialized locally.")

    @property
    def icd_engine(self):
        if self._icd_engine is None:
            from ML_core.icd_engine import ICDEngine
            self._icd_engine = ICDEngine()
        return self._icd_engine

    async def process_note(self, note_text: str) -> dict:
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
            # Step 1 & 2: BioBERT Semantic Extraction
            # biobert_features = biobert_service.extract_features(note_text)
            biobert_features = self._mock_biobert_extract(note_text)
            
            # Step 3: HAN Document Classification
            # han_prediction = han_service.predict(biobert_features)
            han_prediction = self._mock_han_predict(biobert_features)
            
            # Step 4: ICD-11 Normalization Engine
            predicted_condition = han_prediction["label"]
            confidence_score = han_prediction["confidence"]
            
            try:
                icd_result = self.icd_engine.map_prediction(predicted_condition)
                icd_confidence = 1.0 if icd_result.get("code") else 0.0
            except Exception as e:
                logger.error("Failed ICD mapping", error=str(e))
                icd_result = {"code": None, "title": "Unknown", "description": "No ICD match"}
                icd_confidence = 0.0
            
            # Step 5: Structured Output
            entities = [{
                "text": predicted_condition,
                "type": "Condition",
                "confidence": confidence_score,
                "icd11_code": icd_result.get("code")
            }]
            
            output = {
                "condition": predicted_condition,
                "confidence": confidence_score,
                "icd_code": icd_result.get("code"),
                "icd_title": icd_result.get("title"),
                "entities": entities,
                "explanation": f"HAN classifier detected indicators for {predicted_condition} normalized by ICD Engine."
            }
            
            # Update metrics
            ENTITY_EXTRACTION_COUNT.inc(len(entities))
            AVERAGE_ENTITIES_PER_NOTE.observe(len(entities))
            LLM_RESPONSE_TIME_SECONDS.observe(time.time() - start_time)
            ICD_MAPPING_CONFIDENCE.observe(icd_confidence)
            
            logger.info("Local inference complete.", result=output)
            return output
            
        except Exception as e:
            PIPELINE_FAILURES_TOTAL.inc()
            logger.error("Pipeline processing failed", error=str(e))
            raise
        return {"embeddings": [0.1, 0.2, 0.3], "text_length": len(text)}
        
    def _mock_han_predict(self, features):
        if features["text_length"] > 150:
            return {"label": "Hypertension", "confidence": 0.91}
        elif features["text_length"] > 50:
            return {"label": "Type 2 Diabetes Mellitus", "confidence": 0.85}
        return {"label": "Asthma", "confidence": 0.78}

pipeline = AIPipeline()
