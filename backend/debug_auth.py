import sys
import os
sys.path.insert(0, os.path.abspath('.'))

import pymongo
from firebase_admin import auth
from core.config import settings
from core.security import init_firebase

init_firebase()

# 1. Update MongoDB role for Admin
client = pymongo.MongoClient(settings.MONGODB_URI)
db = client[settings.DATABASE_NAME]

# Fixing admin role
result = db.users.update_one(
    {"email": "godfrey@entityease.org"},
    {"$set": {"role": "admin"}}
)
print(f"Updated godfrey@entityease.org to admin: {result.modified_count} docs")

# 2. Check Firebase Users
print("Firebase Users:")
for user in auth.list_users().iterate_all():
    print(f"{user.email} - {user.uid}")
