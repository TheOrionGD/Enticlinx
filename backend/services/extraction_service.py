import structlog
from bson import ObjectId
from database.mongodb import get_db
from models.extraction import ExtractionInDB
from services.gemini_service import extract_entities
from utils.metrics import calculate_average_confidence

logger = structlog.get_logger()

async def process_extraction(note_id: str, note_text: str, model_version: str = "gemini-1.5-pro") -> dict:
    db = get_db()
    
    # Check if we already have an extraction for this note
    existing = await db.extractions.find_one({"note_id": note_id})
    if existing:
        # Map _id to id for responses
        existing["id"] = str(existing.pop("_id"))
        return {"success": True, "data": existing, "message": "Extraction already exists"}
        
    logger.info("Starting entity extraction for note", note_id=note_id)
    
    # Call Gemini
    gemini_result = await extract_entities(note_text)
    latency = gemini_result["latency"]
    entities_data = gemini_result["data"].get("entities", [])
    
    # Compute average confidence
    avg_confidence = calculate_average_confidence(entities_data)
    
    extraction = ExtractionInDB(
        note_id=note_id,
        entities=entities_data,
        model_version=model_version,
        average_confidence=avg_confidence,
        latency_ms=latency * 1000  # convert to ms
    )
    
    # Store extraction
    result = await db.extractions.insert_one(extraction.model_dump(by_alias=True))
    extraction.id = result.inserted_id
    
    msg = "Extraction successful" if gemini_result["success"] else "Extraction failed, returning empty entities securely."
    
    data_out = extraction.model_dump(by_alias=False)
    data_out["id"] = str(data_out["id"])
    
    return {
        "success": True, # Still success true but empty list if fail
        "data": data_out,
        "message": msg if gemini_result["success"] else f"WARNING: {msg}"
    }

async def get_extraction_by_id(ext_id: str) -> dict | None:
    db = get_db()
    if not ObjectId.is_valid(ext_id):
        return None
    extraction = await db.extractions.find_one({"_id": ObjectId(ext_id)})
    if extraction:
        extraction["id"] = str(extraction.pop("_id"))
    return extraction
