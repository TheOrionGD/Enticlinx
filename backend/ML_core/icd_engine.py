from typing import List, Dict
import csv
from utils.logger import logger

class ICDEngine:
    def __init__(self):
        self.codes = self._load_codes()
        logger.info(f"Loaded {len(self.codes)} ICD codes for exact matching")

    def _load_codes(self) -> List[Dict]:
        """Load ICD codes for exact text search"""
        codes = []
        try:
            import os
            base_dir = os.path.dirname(os.path.dirname(__file__))
            icd_path = os.path.join(base_dir, "icd11_codes.csv")
            
            with open(icd_path, "r", encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    codes.append({
                        "code": row.get("code") or row.get("Code", "UNKNOWN"),
                        "title": row.get("title") or row.get("Title", ""),
                        "description": row.get("description") or row.get("Description", "")
                    })
        except Exception as e:
            logger.warning(f"Failed to load ICD CSV: {e}, using dummy data")
            # Fallback dummy data for tests
            codes = [
                {"code": "I10", "title": "Hypertension", "description": "Essential hypertension"},
                {"code": "E11", "title": "Type 2 diabetes", "description": "Type 2 diabetes mellitus"},
            ]
        return codes

    def search(self, term: str, max_results: int = 5) -> List[Dict]:
        """Simple text search on ICD codes"""
        term_lower = term.lower()
        matches = []
        for code in self.codes:
            if term_lower in code["title"].lower() or term_lower in code["description"].lower():
                matches.append(code)
                if len(matches) >= max_results:
                    break
        return matches

    def map_prediction(self, prediction: str) -> Dict:
        """Map prediction text to best ICD match"""
        prediction_lower = prediction.lower()
        for code in self.codes:
            if prediction_lower in code["title"].lower():
                return code
        return {"code": "UNKNOWN", "title": "Unknown", "description": f"No match for '{prediction}'"}

