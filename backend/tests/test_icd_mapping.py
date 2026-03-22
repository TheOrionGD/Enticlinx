import pytest
from ML_core.icd_semantic_engine import ICDSemanticEngine
from ML_core.icd_engine import ICDEngine

def test_icd_semantic_engine_initialization():
    """Test ICD semantic engine loads correctly"""
    engine = ICDSemanticEngine()
    assert engine.model is not None
    assert engine.index is not None
    assert len(engine.icd_data) > 0
    assert engine.embeddings is not None

def test_icd_semantic_mapping():
    """Test semantic mapping of medical terms"""
    engine = ICDSemanticEngine()
    
    # Test known condition
    result = engine.map_term("hypertension")
    assert result["icd_code"] != "UNKNOWN"
    assert result["confidence"] > 0
    
    # Test unknown condition
    result = engine.map_term("nonexistent_condition_xyz")
    assert result["icd_code"] == "UNKNOWN"
    assert result["confidence"] == 0.0

def test_icd_engine_search():
    """Test ICD engine text search"""
    engine = ICDEngine()
    
    results = engine.search("diabetes")
    assert len(results) > 0
    assert "code" in results[0]
    assert "title" in results[0]

def test_icd_engine_map_prediction():
    """Test prediction mapping"""
    engine = ICDEngine()
    
    result = engine.map_prediction("Type 2 Diabetes Mellitus")
    assert "code" in result
    assert "title" in result
    assert "description" in result

@pytest.mark.asyncio
async def test_icd_pipeline_integration():
    """Test complete ICD mapping pipeline"""
    from services.ai_pipeline import pipeline
    
    note_text = "Patient diagnosed with hypertension and diabetes."
    result = await pipeline.process_note(note_text)
    
    assert "icd_code" in result
    assert result["icd_code"] is not None
    assert result["confidence"] > 0
    assert len(result["entities"]) > 0
    
    entity = result["entities"][0]
    assert "icd11_code" in entity
    assert entity["icd11_code"] is not None