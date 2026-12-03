import os
from pymongo import MongoClient
from dotenv import load_dotenv

def fix_user_status():
    load_dotenv()
    mongodb_uri = os.getenv("VITE_MONGODB_URI")
    db_name = os.getenv("DATABASE_NAME", "enticlinx")
    
    if not mongodb_uri:
        print("VITE_MONGODB_URI not found")
        return

    client = MongoClient(mongodb_uri)
    db = client[db_name]
    users_col = db.users
    
    print(f"Updating user statuses in {db_name}.users...")
    result = users_col.update_many({}, {"$set": {"status": "active"}})
    print(f"Matched: {result.matched_count}, Modified: {result.modified_count}")
            
    client.close()

if __name__ == "__main__":
    fix_user_status()
