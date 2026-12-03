from typing import List, Dict
import csv
import os
import structlog
from utils.logger import logger


class ICDEngine:
    """
    Exact-match ICD code engine.

    Fails hard at startup if the ICD CSV is unavailable — this is
    intentional. A system cannot safely process clinical notes without
    a valid, complete ICD code table.
    
    ERROR OBSERVABILITY:
    - Logs absolute file path
    - Logs current working directory
    - Logs environment variables (excluding secrets)
    - Logs file existence check result
    - Raises RuntimeError with full context
    """

    def __init__(self):
        self.codes = self._load_codes()
        logger.info(f"Loaded {len(self.codes)} ICD codes for exact matching")

    def _load_codes(self) -> List[Dict]:
        """
        Load ICD codes from CSV. Raises RuntimeError if unavailable.
        
        Comprehensive error observability:
        - Logs absolute file path
        - Logs current working directory  
        - Logs environment variables (excluding secrets)
        - Logs file existence check result
        """
        codes = []
        try:
            base_dir = os.path.dirname(os.path.dirname(__file__))
            icd_path = os.path.join(base_dir, "icd11_codes.csv")
            
            # ── ERROR OBSERVABILITY ──
            abs_path = os.path.abspath(icd_path)
            cwd = os.getcwd()
            file_exists = os.path.exists(abs_path)
            file_size = os.path.getsize(abs_path) if file_exists else 0
            
            # Log environment context (sanitized - no secrets)
            env_context = {
                "PYTHONPATH": os.environ.get("PYTHONPATH", ""),
                "VIRTUAL_ENV": os.environ.get("VIRTUAL_ENV", ""),
            }
            
            logger.info(
                "ICD CSV loading context (FORENSIC TRACE)",
                icd_csv_path=abs_path,
                working_directory=cwd,
                file_exists=file_exists,
                file_size_bytes=file_size,
                environment=env_context
            )
            
            if not file_exists:
                # List directory contents for debugging
                parent_dir = os.path.dirname(abs_path)
                try:
                    dir_contents = os.listdir(parent_dir)
                    logger.error(
                        "Parent directory contents",
                        parent_dir=parent_dir,
                        contents=dir_contents
                    )
                except Exception as list_err:
                    logger.error(f"Could not list parent directory: {list_err}")
                
                raise FileNotFoundError(f"ICD CSV not found at: {abs_path}")
            
            with open(abs_path, "r", encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    codes.append({
                        "code": row.get("code") or row.get("Code", "UNKNOWN"),
                        "title": row.get("title") or row.get("Title", ""),
                        "description": row.get("description") or row.get("Description", "")
                    })
            
            logger.info(f"Successfully loaded {len(codes)} ICD codes from {abs_path}")

        except FileNotFoundError:
            # Re-raise with full context
            raise RuntimeError(
                f"System boot failed: icd11_codes.csv not found.\n"
                f"Expected path: {abs_path}\n"
                f"Working directory: {cwd}\n"
                f"Please ensure icd11_codes.csv exists in the Backend directory."
            )
        except Exception as e:
            # Comprehensive error logging before raising
            error_ctx = {
                "error_type": type(e).__name__,
                "error_message": str(e),
                "icd_csv_path": abs_path if 'abs_path' in dir() else "unknown",
                "working_directory": cwd if 'cwd' in dir() else "unknown",
                "file_exists": file_exists if 'file_exists' in dir() else "unknown"
            }
            logger.error(
                "FATAL: Failed to load ICD CSV",
                **error_ctx
            )
            raise RuntimeError(
                f"System boot failed: Failed to load icd11_codes.csv.\n"
                f"Error: {type(e).__name__}: {e}\n"
                f"Path: {error_ctx['icd_csv_path']}\n"
                f"CWD: {error_ctx['working_directory']}\n"
                f"File exists: {error_ctx['file_exists']}"
            )

        if not codes:
            raise RuntimeError(
                f"System boot failed: icd11_codes.csv was found but is empty.\n"
                f"Path: {abs_path}\n"
                f"Please ensure the CSV file contains valid ICD code data."
            )

        return codes

    def search(self, term: str, max_results: int = 5) -> List[Dict]:
        """Simple text search on ICD codes."""
        term_lower = term.lower()
        matches = []
        for code in self.codes:
            if (term_lower in code["title"].lower()
                    or term_lower in code["description"].lower()):
                matches.append(code)
                if len(matches) >= max_results:
                    break
        return matches

    def map_prediction(self, prediction: str) -> Dict:
        """Map prediction text to best ICD match."""
        prediction_lower = prediction.lower()
        for code in self.codes:
            if prediction_lower in code["title"].lower():
                return code
        return {
            "code": "UNKNOWN",
            "title": "Unknown",
            "description": f"No match for '{prediction}'"
        }
