import asyncio
from datetime import datetime, timezone
import structlog
from motor.motor_asyncio import AsyncIOMotorClient
import firebase_admin
from firebase_admin import credentials, auth

from core.config import settings

logger = structlog.get_logger()

DEMO_USERS = [
    {
        "email": "gangash@entityease.org",
        "password": "password123",
        "role": "clinician",
        "name": "Dr. Gangash"
    },
    {
        "email": "godfrey@entityease.org",
        "password": "password123",
        "role": "admin",
        "name": "System Admin"
    },
    {
        "email": "devicharan@entityease.org",
        "password": "password123",
        "role": "auditor",
        "name": "Audit Officer"
    }
]

# STATIC DATA FOR MIGRATION - REPLACE FRONTEND HARDCODED VALUES
SYSTEM_CONSTANTS = [
    {
        "key": "roles",
        "name": "User Roles",
        "type": "enum",
        "data": {
            "ADMIN": "admin",
            "CLINICIAN": "clinician",
            "AUDITOR": "auditor",
            "USER": "user"
        }
    },
    {
        "key": "entity_colors",
        "name": "Clinical Entity Colors",
        "type": "lookup",
        "data": {
            "PROBLEM": "text-clinical-rose bg-clinical-rose/10 border-clinical-rose/20",
            "SYMPTOM": "text-clinical-amber bg-clinical-amber/10 border-clinical-amber/20",
            "MEDICATION": "text-clinical-slate bg-clinical-slate/10 border-clinical-slate/20",
            "PROCEDURE": "text-clinical-teal bg-clinical-teal/10 border-clinical-teal/20",
            "ANATOMY": "text-clinical-violet bg-clinical-violet/10 border-clinical-violet/20"
        }
    }
]

DEPARTMENTS = [
    {"name": "Cardiology", "code": "CARD", "color": "#e55a5a"},
    {"name": "General Medicine", "code": "GEN", "color": "#4fd1c5"},
    {"name": "Oncology", "code": "ONC", "color": "#8b5cf6"},
    {"name": "Neurology", "code": "NEURO", "color": "#06b6d4"},
    {"name": "Orthopaedics", "code": "ORTHO", "color": "#10b981"},
    {"name": "Gastroenterology", "code": "GASTRO", "color": "#f59e0b"},
    {"name": "Emergency", "code": "ER", "color": "#ef4444"}
]

async def verify_and_seed():
    print("🚀 Starting Database Verification and Seeding Process...\n")
    
    # --- 1. Database Verification ---
    print("--- 1. Database Verification ---")
    client = AsyncIOMotorClient(settings.MONGODB_URI)
    db_name = settings.DATABASE_NAME
    db = client[db_name]
    
    # Confirm database exists
    databases = await client.list_database_names()
    print(f"Available databases: {', '.join(databases)}")
    if db_name in databases:
        print(f"✅ Target database '{db_name}' exists.")
    else:
        print(f"⚠️ Target database '{db_name}' does not exist yet (will be created upon insert).")
        
    # Confirm collections exist and report counts
    collections = await db.list_collection_names()
    print(f"\nAvailable collections in '{db_name}': {', '.join(collections) if collections else 'None'}")
    
    expected_collections = ["users", "extractions", "notes", "jobs"]
    print("\nCollection Document Counts:")
    collection_counts = {}
    for coll in expected_collections:
        count = await db[coll].count_documents({})
        collection_counts[coll] = count
        status = "✅ exists" if coll in collections else "⚠️ missing"
        print(f" - {coll}: {count} documents ({status})")
        
    print("\n--- 2. Seed Demo Users ---")
    
    # Initialize Firebase if not already
    try:
        if not firebase_admin._apps:
            if settings.GOOGLE_APPLICATION_CREDENTIALS:
                cred = credentials.Certificate(settings.GOOGLE_APPLICATION_CREDENTIALS)
                firebase_admin.initialize_app(cred)
            else:
                firebase_admin.initialize_app()
    except Exception as e:
        print(f"⚠️ Firebase Init Error: {e}")

    results = {
        "firebase_created": 0,
        "firebase_existing": 0,
        "mongodb_upserted": 0,
        "errors": []
    }
    
    for user_data in DEMO_USERS:
        email = user_data["email"]
        password = user_data["password"]
        role = user_data["role"]
        name = user_data["name"]
        
        uid = None
        
        # Firebase Sync
        try:
            firebase_user = auth.get_user_by_email(email)
            uid = firebase_user.uid
            results["firebase_existing"] += 1
            print(f"✅ Firebase user already exists: {email} (UID: {uid})")
        except auth.UserNotFoundError:
            try:
                firebase_user = auth.create_user(
                    email=email,
                    password=password,
                    display_name=name
                )
                uid = firebase_user.uid
                results["firebase_created"] += 1
                print(f"➕ Firebase user created: {email} (UID: {uid})")
            except Exception as e:
                err_msg = f"Failed to create Firebase user {email}: {str(e)}"
                print(f"❌ {err_msg}")
                results["errors"].append(err_msg)
                continue
        except Exception as e:
            err_msg = f"Firebase error for {email}: {str(e)}"
            print(f"❌ {err_msg}")
            results["errors"].append(err_msg)
            continue
            
        # MongoDB Sync
        if uid:
            now_iso = datetime.now(timezone.utc).isoformat()
            try:
                db_result = await db.users.update_one(
                    {"email": email},
                    {
                        "$set": {
                            "uid": uid,
                            "role": role,
                            "name": name,
                            "last_login": now_iso
                        },
                        "$setOnInsert": {
                            "created_at": now_iso
                        }
                    },
                    upsert=True
                )
                results["mongodb_upserted"] += 1
                if db_result.upserted_id:
                    print(f"➕ MongoDB user inserted: {email}")
                else:
                    print(f"✅ MongoDB user updated: {email}")
            except Exception as e:
                err_msg = f"MongoDB upsert failed for {email}: {str(e)}"
                print(f"❌ {err_msg}")
                results["errors"].append(err_msg)
                
    print("\n--- 3. Verification Post-Seeding ---")
    
    final_users = []
    async for doc in db.users.find({"email": {"$in": [u["email"] for u in DEMO_USERS]}}):
        final_users.append({
            "id": str(doc["_id"]),
            "email": doc.get('email'),
            "role": doc.get('role'),
            "name": doc.get('name')
        })
    
    print(f"Found {len(final_users)} out of {len(DEMO_USERS)} demo users in MongoDB.")
    for u in final_users:
        print(f" - Doc ID: {u['id']}, Email: {u.get('email')}, Role: {u.get('role')}, Name: {u.get('name')}")
        
    print("\nVerified Firebase Authentication for demo users:")
    verified_firebase_users = []
    for u in DEMO_USERS:
        try:
            fb_u = auth.get_user_by_email(u["email"])
            print(f" - {fb_u.email} exists with UID: {fb_u.uid}")
            verified_firebase_users.append({"email": fb_u.email, "uid": fb_u.uid})
        except Exception as e:
            print(f" - ❌ Could not verify {u['email']} in Firebase: {e}")

    print("\n--- 4. Summary Report ---")
    print(f"Users created in Firebase:      {results['firebase_created']}")
    print(f"Users already existing in Firebase: {results['firebase_existing']}")
    print(f"Users upserted/inserted in MongoDB: {results['mongodb_upserted']}")
    if results['errors']:
        print("\nErrors Encountered:")
        for err in results['errors']:
            print(f" - {err}")
    
    client.close()
    
    # Return everything for the API endpoint
    return {
        "database_info": {
            "databases": databases,
            "target_database_exists": db_name in databases,
            "collections_found": collections,
            "document_counts": collection_counts
        },
        "seeding_results": results,
        "verification_post_seed": {
            "mongodb_users_found": len(final_users),
            "mongodb_users": final_users,
            "firebase_users_verified": len(verified_firebase_users),
            "firebase_users": verified_firebase_users
        }
    }

if __name__ == "__main__":
    asyncio.run(verify_and_seed())
