"""
ICD mapping integration tests.

These tests verify:
- ICDEngine raises RuntimeError when CSV is missing (fail-closed)
- When CSV is present, search and map_prediction work correctly
- ICDSemanticEngine behaves consistently
"""

import pytest
import os


ICD_CSV_PRESENT = os.path.exists(
    os.path.join(os.path.dirname(os.path.dirname(__file__)), "icd11_codes.csv")
)

requires_icd_csv = pytest.mark.skipif(
    not ICD_CSV_PRESENT,
    reason="icd11_codes.csv not present in this environment"
)


def test_icd_engine_fails_closed_without_csv(tmp_path, monkeypatch):
    """
    ICDEngine MUST raise RuntimeError at startup when the CSV is missing.
    This is the core fail-closed boot guarantee.
    """
    # Point the engine at a directory with no CSV
    monkeypatch.chdir(tmp_path)
    from ML_core import icd_engine
    import importlib

    # Monkeypatch dirname to return tmp_path so icd_path doesn't exist
    original_dirname = os.path.dirname

    def fake_dirname(path):
        result = original_dirname(path)
        if "icd_engine" in path:
            return str(tmp_path / "ML_core")
        return result

    monkeypatch.setattr(os.path, "dirname", fake_dirname)

    # Force reload so the monkeypatch takes effect
    importlib.reload(icd_engine)
    with pytest.raises(RuntimeError, match="icd11_codes.csv"):
        icd_engine.ICDEngine()


@requires_icd_csv
def test_icd_semantic_engine_initialization():
    """Test ICD semantic engine loads correctly"""
    from ML_core.icd_semantic_engine import ICDSemanticEngine
    engine = ICDSemanticEngine()
    assert engine.model is not None
    assert engine.index is not None
    assert len(engine.icd_data) > 0
    assert engine.embeddings is not None


@requires_icd_csv
def test_icd_semantic_mapping():
    """Test semantic mapping of medical terms"""
    from ML_core.icd_semantic_engine import ICDSemanticEngine
    engine = ICDSemanticEngine()

    result = engine.map_term("hypertension")
    assert result["icd_code"] != "UNKNOWN"
    assert result["confidence"] > 0

    result = engine.map_term("nonexistent_condition_xyz")
    assert result["icd_code"] == "UNKNOWN"
    assert result["confidence"] == 0.0


@requires_icd_csv
def test_icd_engine_search():
    """Test ICD engine text search"""
    from ML_core.icd_engine import ICDEngine
    engine = ICDEngine()

    results = engine.search("diabetes")
    assert len(results) > 0
    assert "code" in results[0]
    assert "title" in results[0]


@requires_icd_csv
def test_icd_engine_map_prediction():
    """Test prediction mapping"""
    from ML_core.icd_engine import ICDEngine
    engine = ICDEngine()

    result = engine.map_prediction("Type 2 Diabetes Mellitus")
    assert "code" in result
    assert "title" in result
    assert "description" in result


@requires_icd_csv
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
