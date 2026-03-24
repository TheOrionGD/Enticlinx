"""
Firebase Authentication Debug Utility

This module provides diagnostic tools for troubleshooting Firebase authentication
issues in the EntityEase backend.

Usage:
    python debug_auth.py
    
    # Or import directly:
    from debug_auth import diagnose_auth, test_token_verification
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone
from typing import Optional

import structlog

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

logger = structlog.get_logger()


class AuthDiagnosticResult:
    """Container for authentication diagnostic results."""
    
    def __init__(self):
        self.checks = []
        self.passed = True
        self.summary = ""
        
    def add_check(self, name: str, passed: bool, details: str = ""):
        self.checks.append({
            "name": name,
            "passed": passed,
            "details": details
        })
        if not passed:
            self.passed = False
            
    def to_dict(self) -> dict:
        return {
            "passed": self.passed,
            "checks": self.checks,
            "summary": self.summary,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }


async def check_firebase_initialization() -> tuple[bool, str]:
    """Check if Firebase Admin SDK is properly initialized."""
    try:
        import firebase_admin
        
        if firebase_admin._apps:
            app = list(firebase_admin._apps.values())[0]
            project_id = getattr(app, 'project_id', 'unknown')
            return (True, f"Initialized with project: {project_id}")
        else:
            return (False, "Firebase Admin SDK not initialized")
    except Exception as e:
        return (False, f"Error checking Firebase: {e}")


async def check_firebase_credentials() -> tuple[bool, str]:
    """Check if Firebase credentials are properly configured."""
    try:
        from core.config import settings
        
        checks = []
        
        # Check for environment-based credentials
        if settings.FIREBASE_CLIENT_EMAIL and settings.FIREBASE_PRIVATE_KEY:
            checks.append("Environment variables: ✓")
        else:
            checks.append("Environment variables: ✗ (not configured)")
        
        # Check for file-based credentials
        cred_path = settings.GOOGLE_APPLICATION_CREDENTIALS
        if cred_path:
            if os.path.exists(cred_path):
                checks.append(f"Credentials file: ✓ ({cred_path})")
                # Validate JSON format
                try:
                    with open(cred_path) as f:
                        json.load(f)
                    checks.append("Credentials file JSON: ✓")
                except json.JSONDecodeError as e:
                    checks.append(f"Credentials file JSON: ✗ ({e})")
                    return (False, "\n".join(checks))
            else:
                checks.append(f"Credentials file: ✗ (file not found: {cred_path})")
        else:
            checks.append("Credentials file: ✗ (not configured)")
        
        # Check project ID
        if settings.FIREBASE_PROJECT_ID:
            checks.append(f"Project ID: ✓ ({settings.FIREBASE_PROJECT_ID})")
        else:
            checks.append("Project ID: ✗ (not configured)")
        
        all_good = all("✓" in c for c in checks)
        return (all_good, "\n".join(checks))
        
    except Exception as e:
        return (False, f"Error checking credentials: {e}")


async def check_database_connection() -> tuple[bool, str]:
    """Check if MongoDB is accessible."""
    try:
        from database.mongodb import get_db
        
        db = get_db()
        if db is None:
            return (False, "Database connection unavailable (get_db returned None)")
        
        # Try to ping the database
        try:
            await db.command("ping")
            return (True, "Database connection successful")
        except Exception as e:
            return (False, f"Database ping failed: {e}")
            
    except Exception as e:
        return (False, f"Error checking database: {e}")


async def test_token_verification(token: str) -> tuple[bool, str]:
    """Test Firebase token verification."""
    try:
        from core.security import verify_token_detailed
        
        result, error = await verify_token_detailed(token)
        
        if error:
            return (False, f"Token verification failed: {error}")
        
        uid = result.get("uid") or result.get("sub", "unknown")
        email = result.get("email", "unknown")
        exp = result.get("exp", 0)
        exp_dt = datetime.fromtimestamp(exp, tz=timezone.utc) if exp else "unknown"
        
        return (True, f"Token valid\n  UID: {uid}\n  Email: {email}\n  Expires: {exp_dt}")
        
    except Exception as e:
        return (False, f"Error verifying token: {e}")


async def test_database_user_lookup(uid: str) -> tuple[bool, str]:
    """Test database user lookup by UID."""
    try:
        from database.mongodb import get_db
        
        db = get_db()
        if db is None:
            return (False, "Database unavailable")
        
        user = await db.users.find_one({"uid": uid})
        
        if user:
            user_id = str(user.get("_id", ""))
            role = user.get("role", "unknown")
            email = user.get("email", "unknown")
            return (True, f"User found\n  UID: {uid}\n  Role: {role}\n  Email: {email}\n  DB ID: {user_id}")
        else:
            return (False, f"User not found in database: {uid}")
            
    except Exception as e:
        return (False, f"Error looking up user: {e}")


async def diagnose_auth(token: Optional[str] = None, uid: Optional[str] = None) -> AuthDiagnosticResult:
    """
    Run comprehensive authentication diagnostics.
    
    Args:
        token: Optional Firebase token to test
        uid: Optional user UID to test database lookup
        
    Returns:
        AuthDiagnosticResult with all diagnostic checks
    """
    result = AuthDiagnosticResult()
    
    # Check 1: Firebase initialization
    passed, details = await check_firebase_initialization()
    result.add_check("Firebase SDK Initialization", passed, details)
    
    # Check 2: Firebase credentials
    passed, details = await check_firebase_credentials()
    result.add_check("Firebase Credentials", passed, details)
    
    # Check 3: Database connection
    passed, details = await check_database_connection()
    result.add_check("Database Connection", passed, details)
    
    # Check 4: Token verification (if token provided)
    if token:
        passed, details = await test_token_verification(token)
        result.add_check("Token Verification", passed, details)
        
        # If token is valid, try to look up the user
        if passed and uid:
            passed, details = await test_database_user_lookup(uid)
            result.add_check("Database User Lookup", passed, details)
    elif uid:
        # Only UID provided, just do database lookup
        passed, details = await test_database_user_lookup(uid)
        result.add_check("Database User Lookup", passed, details)
    
    # Generate summary
    passed_count = sum(1 for c in result.checks if c["passed"])
    total_count = len(result.checks)
    result.summary = f"Passed {passed_count}/{total_count} checks"
    
    return result


async def main():
    """CLI for running authentication diagnostics."""
    import argparse
    
    parser = argparse.ArgumentParser(
        description="Firebase Authentication Diagnostic Tool"
    )
    parser.add_argument(
        "--token", "-t",
        help="Firebase token to verify"
    )
    parser.add_argument(
        "--uid", "-u",
        help="User UID to look up in database"
    )
    parser.add_argument(
        "--json", "-j",
        action="store_true",
        help="Output as JSON"
    )
    
    args = parser.parse_args()
    
    print("\n" + "=" * 70)
    print("FIREBASE AUTHENTICATION DIAGNOSTICS")
    print("=" * 70 + "\n")
    
    result = await diagnose_auth(token=args.token, uid=args.uid)
    
    # Display results
    for check in result.checks:
        status = "✓ PASS" if check["passed"] else "✗ FAIL"
        print(f"\n[{status}] {check['name']}")
        if check["details"]:
            for line in check["details"].split("\n"):
                print(f"    {line}")
    
    print("\n" + "-" * 70)
    print(f"SUMMARY: {result.summary}")
    print("-" * 70)
    
    if result.passed:
        print("\n✓ All checks passed! Authentication should work correctly.")
    else:
        print("\n✗ Some checks failed. Review the failures above.")
        print("\nCommon solutions:")
        print("  1. Ensure serviceAccountKey.json exists and is valid")
        print("  2. Check that FIREBASE_PROJECT_ID is set correctly")
        print("  3. Verify MongoDB is running and accessible")
        print("  4. Ensure the user exists in the database")
    
    print("\n" + "=" * 70)
    
    if args.json:
        print("\nJSON Output:")
        print(json.dumps(result.to_dict(), indent=2, default=str))


if __name__ == "__main__":
    asyncio.run(main())
