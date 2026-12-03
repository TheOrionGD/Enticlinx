import os
from pymongo import MongoClient
from dotenv import load_dotenv

def check_users():
    load_dotenv()
    mongodb_uri = os.getenv("VITE_MONGODB_URI")
    db_name = os.getenv("DATABASE_NAME", "enticlinx")
    
    if not mongodb_uri:
        print("VITE_MONGODB_URI not found")
        return

    client = MongoClient(mongodb_uri)
    db = client[db_name]
    users_col = db.users
    
    emails_to_check = [
        "godfrey@enticlinx.org",
        "gangash@enticlinx.org",
        "devicharan@enticlinx.org"
    ]
    
    print(f"Checking users in {db_name}.users collection...")
    for email in emails_to_check:
        user = users_col.find_one({"email": email})
        if user:
            print(f"[FOUND] {email} (Role: {user.get('role', 'N/A')})")
        else:
            print(f"[MISSING] {email}")
            
    client.close()

if __name__ == "__main__":
    check_users()
