import os
from pymongo import MongoClient
from dotenv import load_dotenv
import bcrypt
import uuid

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    return hashed.decode('utf-8')

def seed_users():
    load_dotenv()
    mongodb_uri = os.getenv("VITE_MONGODB_URI")
    db_name = os.getenv("DATABASE_NAME", "enticlinx")
    
    if not mongodb_uri:
        print("VITE_MONGODB_URI not found")
        return

    client = MongoClient(mongodb_uri)
    db = client[db_name]
    users_col = db.users
    
    users_to_add = [
        {
            "email": "godfrey@enticlinx.org",
            "full_name": "Godfrey Admin",
            "role": "admin",
            "password": "password123"
        },
        {
            "email": "gangash@enticlinx.org",
            "full_name": "Dr. Gangash",
            "role": "doctor",
            "password": "password123"
        },
        {
            "email": "devicharan@enticlinx.org",
            "full_name": "Devicharan Auditor",
            "role": "auditor",
            "password": "password123"
        }
    ]
    
    print(f"Seeding users to {db_name}.users collection...")
    for user_data in users_to_add:
        existing_user = users_col.find_one({"email": user_data["email"]})
        
        if existing_user:
            # Update
            doc = {
                "full_name": user_data["full_name"],
                "role": user_data["role"],
                "password_hash": hash_password(user_data["password"]),
                "status": "active",
                "is_verified": True
            }
            users_col.update_one({"email": user_data["email"]}, {"$set": doc})
            print(f"Updated user: {user_data['email']}")
        else:
            # Create
            doc = {
                "uid": str(uuid.uuid4()),  # Provide unique ID to satisfy index
                "email": user_data["email"],
                "full_name": user_data["full_name"],
                "role": user_data["role"],
                "password_hash": hash_password(user_data["password"]),
                "status": "active",
                "is_verified": True
            }
            users_col.insert_one(doc)
            print(f"Created user: {user_data['email']}")
            
    client.close()

if __name__ == "__main__":
    seed_users()
