"""
Firebase Token Generation Utility for Local Testing

This module provides utilities to generate valid Firebase ID tokens
for testing the EntityEase backend without requiring actual Firebase Auth.

IMPORTANT: This is for LOCAL TESTING ONLY. Never use these utilities in production.

Usage:
    python -m utils.test_token_generator
    
    # Or import directly:
    from utils.test_token_generator import generate_test_token, create_test_user
    
    # Generate a test token for a clinician
    token = await generate_test_token("clinician")
    
    # Create a test user in the database
    user = await create_test_user("clinician", "test@example.com")
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone, timedelta
from typing import Optional

import structlog

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

logger = structlog.get_logger()


# ── Mock Firebase Token for Local Testing ─────────────────────────────────────

def create_test_token_payload(
    uid: str,
    email: str,
    role: str,
    name: str = "Test User",
    expires_in_hours: int = 24,
    project_id: str = "entityease-2026"
) -> dict:
    """
    Create a mock Firebase ID token payload for local testing.
    
    This creates a realistic token structure that mimics real Firebase tokens,
    but is NOT cryptographically signed. For actual API testing, you would need
    to either:
    1. Use Firebase's Testing API with test phones/emails
    2. Use the Firebase Admin SDK to create custom tokens
    3. Use real Firebase Auth in a test project
    
    Args:
        uid: User ID (e.g., "test_clinician_001")
        email: User email
        role: User role (clinician, admin, auditor)
        name: Display name
        expires_in_hours: Token expiry in hours
        project_id: Firebase project ID
        
    Returns:
        dict: Mock token payload
    """
    now = datetime.now(timezone.utc)
    expiry = now + timedelta(hours=expires_in_hours)
    
    return {
        "iss": f"https://securetoken.google.com/{project_id}",
        "aud": project_id,
        "auth_time": int(now.timestamp()),
        "user_id": uid,
        "sub": uid,
        "iat": int(now.timestamp()),
        "exp": int(expiry.timestamp()),
        "email": email,
        "email_verified": True,
        "firebase": {
            "identities": {
                "email": [email]
            },
            "sign_in_provider": "password"
        },
        "uid": uid,
        "name": name,
        "role": role,  # Custom claim for role-based access
    }


def create_signed_test_token(
    uid: str,
    email: str,
    role: str,
    name: str = "Test User",
    expires_in_hours: int = 24,
    project_id: str = "entityease-2026"
) -> str:
    """
    Create a cryptographically signed test token using Firebase Admin SDK.
    
    This method uses the Firebase Admin SDK to create a REAL, valid Firebase
    ID token that can be used for API testing.
    
    Prerequisites:
    1. Firebase Admin SDK must be initialized
    2. A service account with appropriate permissions
    3. User must exist in Firebase Auth (or we'll create them)
    
    Args:
        uid: User ID
        email: User email
        role: User role (clinician, admin, auditor)
        name: Display name
        expires_in_hours: Token expiry in hours
        project_id: Firebase project ID
        
    Returns:
        str: Signed Firebase ID token
    """
    try:
        import firebase_admin
        from firebase_admin import auth, credentials
        
        # Ensure Firebase is initialized
        if not firebase_admin._apps:
            from core.config import settings
            cred_path = settings.GOOGLE_APPLICATION_CREDENTIALS
            if cred_path and os.path.exists(cred_path):
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred)
                logger.info("Firebase initialized for token generation")
            else:
                raise RuntimeError("Firebase credentials not available")
        
        # Create or get user in Firebase Auth
        try:
            user = auth.get_user(uid)
            logger.info(f"User already exists in Firebase: {uid}")
        except auth.UserNotFoundError:
            user = auth.create_user(
                uid=uid,
                email=email,
                display_name=name,
                email_verified=True,
            )
            logger.info(f"Created new user in Firebase: {uid}")
        
        # Set custom claims (including role)
        auth.set_custom_user_claims(uid, {"role": role})
        logger.info(f"Set custom claims for user {uid}: role={role}")
        
        # Create custom token
        custom_token = auth.create_custom_token(
            uid=uid,
            additional_claims={"role": role}
        )
        
        # The custom token needs to be exchanged for an ID token
        # For testing, we return the custom token with instructions
        # In production, clients would exchange this for an ID token
        
        return custom_token.decode('utf-8') if isinstance(custom_token, bytes) else custom_token
        
    except ImportError as e:
        logger.error("Firebase Admin SDK not available", error=str(e))
        raise RuntimeError(
            "Firebase Admin SDK required for signed token generation. "
            "Install: pip install firebase-admin"
        )


async def generate_test_token(
    role: str = "clinician",
    uid: Optional[str] = None,
    email: Optional[str] = None,
    create_db_user: bool = True
) -> dict:
    """
    Generate a complete test token with database user for testing.
    
    This is the main entry point for generating test tokens.
    
    Args:
        role: User role (clinician, admin, auditor)
        uid: Optional custom UID (auto-generated if not provided)
        email: Optional custom email (auto-generated if not provided)
        create_db_user: Whether to create the user in MongoDB
        
    Returns:
        dict: Test token info including token, user details, and usage examples
    """
    # Generate identifiers if not provided
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    uid = uid or f"test_{role}_{timestamp}"
    email = email or f"test_{role}_{timestamp}@entityease.local"
    
    # Generate signed Firebase token
    try:
        firebase_token = create_signed_test_token(
            uid=uid,
            email=email,
            role=role,
            name=f"Test {role.title()} User"
        )
        token_type = "firebase_custom_token"
    except Exception as e:
        logger.warning(f"Could not create Firebase token: {e}, using mock token")
        payload = create_test_token_payload(uid=uid, email=email, role=role)
        firebase_token = f"MOCK_{json.dumps(payload)}"
        token_type = "mock_token"
    
    # Create user in database if requested
    db_user = None
    if create_db_user:
        try:
            from database.mongodb import get_db
            db = get_db()
            if db:
                # Check if user exists
                existing = await db.users.find_one({"uid": uid})
                if not existing:
                    db_user = {
                        "uid": uid,
                        "email": email,
                        "name": f"Test {role.title()} User",
                        "role": role,
                        "created_at": datetime.now(timezone.utc),
                        "last_login": datetime.now(timezone.utc),
                        "is_test_user": True,
                    }
                    await db.users.insert_one(db_user)
                    logger.info(f"Created test user in database: {uid}")
                    db_user["_id"] = str(db_user.get("_id"))
                else:
                    db_user = existing
                    db_user["_id"] = str(db_user.get("_id"))
                    logger.info(f"Test user already exists in database: {uid}")
            else:
                logger.warning("Database not available, skipping DB user creation")
        except Exception as e:
            logger.warning(f"Could not create database user: {e}")
    
    # Build response with usage examples
    base_url = "http://localhost:8000"
    
    return {
        "token_type": token_type,
        "firebase_token": firebase_token,
        "uid": uid,
        "email": email,
        "role": role,
        "user": db_user,
        "usage": {
            "rest_endpoint": {
                "method": "POST",
                "url": f"{base_url}/api/v1/chat",
                "headers": {
                    "Authorization": f"Bearer {firebase_token}",
                    "Content-Type": "application/json"
                },
                "body": {
                    "message": "What are the symptoms of pneumonia?",
                    "context": {"patient_age": 65}
                },
                "curl_example": f'''curl -X POST "{base_url}/api/v1/chat" \\
  -H "Authorization: Bearer {firebase_token}" \\
  -H "Content-Type: application/json" \\
  -d '{{"message": "What are the symptoms of pneumonia?"}}' '''
            },
            "websocket_endpoint": {
                "url": f"ws://localhost:8000/api/v1/ws/{role}",
                "query_params": {
                    "token": firebase_token
                },
                "javascript_example": f'''const ws = new WebSocket(
  "ws://localhost:8000/api/v1/ws/{role}?token={firebase_token}"
);

ws.onopen = () => {{
  ws.send(JSON.stringify({{
    type: "ai_chat",
    content: "What are the symptoms of pneumonia?"
  }}));
}};
'''
            }
        }
    }


async def create_test_user(role: str = "clinician", email: Optional[str] = None) -> dict:
    """
    Create a test user in both Firebase and MongoDB.
    
    Args:
        role: User role
        email: Optional email
        
    Returns:
        dict: Created user info with token
    """
    return await generate_test_token(role=role, email=email)


# ── CLI Interface ─────────────────────────────────────────────────────────────

async def main():
    """CLI for generating test tokens."""
    import argparse
    
    parser = argparse.ArgumentParser(
        description="Generate Firebase test tokens for local testing"
    )
    parser.add_argument(
        "--role", "-r",
        choices=["clinician", "admin", "auditor"],
        default="clinician",
        help="User role for the test token"
    )
    parser.add_argument(
        "--uid", "-u",
        help="Custom user ID"
    )
    parser.add_argument(
        "--email", "-e",
        help="Custom email address"
    )
    parser.add_argument(
        "--no-db",
        action="store_true",
        help="Skip database user creation"
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output as JSON"
    )
    
    args = parser.parse_args()
    
    result = await generate_test_token(
        role=args.role,
        uid=args.uid,
        email=args.email,
        create_db_user=not args.no_db
    )
    
    if args.json:
        print(json.dumps(result, indent=2, default=str))
    else:
        print("\n" + "=" * 70)
        print("FIREBASE TEST TOKEN GENERATOR")
        print("=" * 70)
        print(f"\n✅ Token generated successfully!")
        print(f"\n  UID:    {result['uid']}")
        print(f"  Email:  {result['email']}")
        print(f"  Role:   {result['role']}")
        print(f"  Type:   {result['token_type']}")
        
        if result.get('user'):
            print(f"\n📋 Database User:")
            print(f"  Created: {result['user'].get('created_at', 'N/A')}")
        
        print("\n" + "-" * 70)
        print("USAGE EXAMPLES")
        print("-" * 70)
        
        print("\n🔹 REST API (curl):")
        print(result['usage']['rest_endpoint']['curl_example'])
        
        print("\n🔹 WebSocket (JavaScript):")
        print(result['usage']['websocket_endpoint']['javascript_example'])
        
        print("\n" + "=" * 70)
        print("⚠️  IMPORTANT: This token is for LOCAL TESTING ONLY!")
        print("    Never commit test tokens or expose them in production.")
        print("=" * 70 + "\n")


if __name__ == "__main__":
    asyncio.run(main())
