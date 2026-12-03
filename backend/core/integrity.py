"""
System Integrity Enforcement Utility for Enticlinx
Performs runtime checks for forbidden code patterns and logic violations.
"""

import os
import re
import structlog
from core.roles import Role

logger = structlog.get_logger()

FORBIDDEN_PATTERNS = [
    (r"except:\s*pass", "Hidden exception swallowing detected"),
    (r"pending_deterministic_model", "Mock AI logic detected in execution path"),
]

def validate_code_integrity():
    """
    Scans the codebase for critical reliability violations.
    Fails startup if violations are found.
    """
    logger.info("Starting System Integrity Scan...")
    
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    violations = []
    
    # 1. Role Consistency Check
    from core.roles import Role, WORKFLOW_OWNERS, SYSTEM_ACTOR_AI
    for state, role in WORKFLOW_OWNERS.items():
        # Handle both single roles and lists of roles
        roles_to_check = [role] if not isinstance(role, list) else role
        for r in roles_to_check:
            if not isinstance(r, Role) and r != SYSTEM_ACTOR_AI:
                violations.append(f"Invalid role type in WORKFLOW_OWNERS for state {state}")


    # 2. Pattern Matching Scan
    for root, dirs, files in os.walk(backend_dir):
        if "venv" in root or "__pycache__" in root or ".git" in root:
            continue
            
        for file in files:
            if file.endswith(".py") and file != "integrity.py":
                file_path = os.path.join(root, file)
                try:
                    with open(file_path, "r", encoding="utf-8") as f:
                        content = f.read()
                        for pattern, message in FORBIDDEN_PATTERNS:
                            if re.search(pattern, content):
                                # Exclude self and common safe places if any
                                if "FORBIDDEN_PATTERNS" in content and file == "integrity.py": continue
                                violations.append(f"{message} in {file_path}")
                except Exception as e: logger.warning("Silent error suppressed", error=str(e)) # Ignore unreadable files

    if violations:
        for v in violations:
            logger.critical(f"INTEGRITY_VIOLATION: {v}")
        return False
        
    logger.info("System Integrity Scan Passed")
    return True

if __name__ == "__main__":
    if not validate_code_integrity():
        exit(1)
    else:
        exit(0)
