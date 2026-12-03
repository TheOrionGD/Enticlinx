import os
from pymongo import MongoClient
from dotenv import load_dotenv

def debug_users():
    load_dotenv()
    mongodb_uri = os.getenv("VITE_MONGODB_URI")
    db_name = os.getenv("DATABASE_NAME", "enticlinx")
    
    if not mongodb_uri:
        print("VITE_MONGODB_URI not found")
        return

    client = MongoClient(mongodb_uri)
    db = client[db_name]
    users_col = db.users
    
    print(f"Dumping users from {db_name}.users...")
    for user in users_col.find():
        print(f"ID: {user['_id']} | Email: {user.get('email')} | Role: {user.get('role')} | Active: {user.get('is_active')} | Verified: {user.get('is_verified')}")
            
    client.close()

if __name__ == "__main__":
    debug_users()
