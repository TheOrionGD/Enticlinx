import structlog
from datetime import datetime, timezone
from firebase_admin import auth
from firebase_admin.exceptions import FirebaseError

from core.security import init_firebase
from database.mongodb import get_db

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

async def seed_demo_users():
    """
    Idempotent function to seed predefined demo users into 
    Firebase Authentication and MongoDB.
    """
    logger.info("Starting demo users seeding process.")
    
    # Ensure Firebase is initialized
    init_firebase()
    
    db = get_db()
    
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
        
        # 1. Firebase Sync
        try:
            # Check if user exists
            firebase_user = auth.get_user_by_email(email)
            uid = firebase_user.uid
            results["firebase_existing"] += 1
            logger.info(f"Firebase user already exists: {email} (UID: {uid})")
        except auth.UserNotFoundError:
            # Create user if not exists
            try:
                firebase_user = auth.create_user(
                    email=email,
                    password=password,
                    display_name=name
                )
                uid = firebase_user.uid
                results["firebase_created"] += 1
                logger.info(f"Firebase user created: {email} (UID: {uid})")
            except Exception as e:
                err_msg = f"Failed to create Firebase user {email}: {str(e)}"
                logger.error(err_msg)
                results["errors"].append(err_msg)
                continue
        except Exception as e:
            err_msg = f"Firebase error for {email}: {str(e)}"
            logger.error(err_msg)
            results["errors"].append(err_msg)
            continue
            
        # 2. MongoDB Sync
        if uid:
            now_iso = datetime.now(timezone.utc).isoformat()
            
            # Use update_one with upsert=True to prevent duplicates
            # and avoid overwriting created_at for existing users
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
                    logger.info(f"MongoDB user inserted: {email}")
                else:
                    logger.info(f"MongoDB user updated: {email}")
            except Exception as e:
                err_msg = f"MongoDB upsert failed for {email}: {str(e)}"
                logger.error(err_msg)
                results["errors"].append(err_msg)
                
    logger.info("Demo users seeding process completed.", results=results)
    return results
