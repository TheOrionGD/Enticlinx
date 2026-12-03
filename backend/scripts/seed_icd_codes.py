import os
import csv
import logging
from pymongo import MongoClient, UpdateOne
from dotenv import load_dotenv

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

def seed_icd_codes():
    """Seeds ICD-11 codes from CSV to MongoDB."""
    load_dotenv()
    
    mongodb_uri = os.getenv("VITE_MONGODB_URI")
    db_name = os.getenv("DATABASE_NAME", "enticlinx")
    
    if not mongodb_uri:
        logger.error("VITE_MONGODB_URI not found in environment")
        return

    client = MongoClient(mongodb_uri)
    db = client[db_name]
    collection = db.icd_codes
    
    csv_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "icd11_codes.csv")
    
    if not os.path.exists(csv_path):
        logger.error(f"ICD CSV not found at {csv_path}")
        return

    logger.info(f"Reading ICD codes from {csv_path}...")
    
    operations = []
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            code = (row.get("code") or row.get("Code") or "").strip()
            title = (row.get("title") or row.get("Title") or "").strip()
            desc = (row.get("description") or row.get("Description") or "").strip()
            
            if code and title:
                # Use code as unique identifier for upsert
                operations.append(
                    UpdateOne(
                        {"code": code},
                        {
                            "$set": {
                                "code": code,
                                "title": title,
                                "description": desc,
                                "search_text": f"{title} {desc}".strip()
                            }
                        },
                        upsert=True
                    )
                )

    if not operations:
        logger.warning("No valid ICD codes found in CSV")
        return

    logger.info(f"Upserting {len(operations)} ICD codes to MongoDB...")
    
    # Bulk write in batches of 1000
    batch_size = 1000
    for i in range(0, len(operations), batch_size):
        batch = operations[i:i + batch_size]
        result = collection.bulk_write(batch)
        logger.info(f"Batch {i//batch_size + 1} complete. Upserted: {result.upserted_count}, Modified: {result.modified_count}")

    logger.info("ICD seeding complete.")
    client.close()

if __name__ == "__main__":
    seed_icd_codes()
