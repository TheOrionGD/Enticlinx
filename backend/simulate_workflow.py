import httpx
import asyncio
import json
import time

BASE_URL = "http://127.0.0.1:8888/api/v1"

async def simulate():
    async with httpx.AsyncClient(timeout=120.0) as client:
        # 1. Login as Nurse to create and submit note
        print("\n--- [STEP 1] Login as Nurse ---")
        login_resp = await client.post(f"{BASE_URL}/auth/login", json={
            "username_or_email": "nurse@example.com",
            "password": "nurse123"
        })
        if login_resp.status_code != 200:
            print(f"Login failed: {login_resp.text}")
            return
        
        cookies = login_resp.cookies
        print("Nurse logged in.")

        # 2. Create a Note
        print("\n--- [STEP 2] Create Note ---")
        note_resp = await client.post(f"{BASE_URL}/notes", json={
            "title": "Patient Diagnosis Note",
            "content": "Patient presents with severe cough and fever. Suggestive of pneumonia.",
            "patient_name": "John Doe"
        }, cookies=cookies)
        note_data = note_resp.json()["data"]
        note_id = note_data["id"]
        print(f"Note created with ID: {note_id}, Status: {note_data['status']}")

        # 3. Acquire Lock
        print("\n--- [STEP 3] Acquire Lock ---")
        lock_resp = await client.post(f"{BASE_URL}/notes/{note_id}/lock", cookies=cookies)
        print(f"Lock acquired: {lock_resp.json()['message']}")

        # 4. Transition to SUBMITTED
        print("\n--- [STEP 4] Transition to SUBMITTED ---")
        trans_resp = await client.post(f"{BASE_URL}/notes/{note_id}/status?status=SUBMITTED", cookies=cookies)
        if trans_resp.status_code != 200:
            print(f"Transition failed: {trans_resp.status_code} - {trans_resp.text}")
            return
        trans_json = trans_resp.json()
        print(f"Transition result: {trans_json['message']}")
        print(f"New Status: {trans_json['data']['status']}")

        if trans_json['data']['status'] != "SUBMITTED":
            print(f"ERROR: Expected SUBMITTED, got {trans_json['data']['status']}")
            return


        # 5. Trigger Extraction (Synchronous for simulation verification)
        print("\n--- [STEP 5] Run Extraction & Analysis (Synchronous) ---")
        extract_resp = await client.post(f"{BASE_URL}/extraction?sync=true", json={
            "note_id": note_id
        }, cookies=cookies)
        
        if extract_resp.status_code != 200:
            print(f"Extraction failed: {extract_resp.status_code} - {extract_resp.text}")
            return
            
        resp_json = extract_resp.json()
        print(f"Extraction result: {resp_json.get('message', resp_json.get('error', 'Unknown'))}")


        # 6. Verify status is REVIEWED
        note_check = await client.get(f"{BASE_URL}/notes/{note_id}", cookies=cookies)
        status = note_check.json()['data']['status']
        print(f"Post-extraction Status: {status}")
        
        if status != "REVIEWED":
            print(f"ERROR: Expected REVIEWED, got {status}")
            return

        # 7. Login as Doctor to transition to AUDITED
        print("\n--- [STEP 7] Login as Doctor ---")
        doctor_login = await client.post(f"{BASE_URL}/auth/login", json={
            "username_or_email": "doctor@example.com",
            "password": "doctor123"
        })
        if doctor_login.status_code != 200:
            print(f"Doctor login failed: {doctor_login.text}")
            return
        doctor_cookies = doctor_login.cookies
        
        # Doctor acquire lock
        lock_resp = await client.post(f"{BASE_URL}/notes/{note_id}/lock", cookies=doctor_cookies)
        print(f"Doctor Lock acquired: {lock_resp.json()['message']}")

        
        print("\n--- [STEP 8] Doctor transition to AUDITED ---")
        audit_trans = await client.post(f"{BASE_URL}/notes/{note_id}/status?status=AUDITED", cookies=doctor_cookies)
        if audit_trans.status_code != 200:
            print(f"Doctor transition failed: {audit_trans.status_code} - {audit_trans.text}")
            return
            
        note_data = audit_trans.json()["data"]
        print(f"Transition result: {audit_trans.json()['message']}")
        print(f"New Status: {note_data['status']}")


        # 9. Login as Coder to transition to APPROVED
        print("\n--- [STEP 9] Login as Coder (Final Approval) ---")
        coder_login = await client.post(f"{BASE_URL}/auth/login", json={
            "username_or_email": "coder@example.com",
            "password": "coder123"
        })
        if coder_login.status_code != 200:
            print(f"Coder login failed: {coder_login.text}")
            return
        coder_cookies = coder_login.cookies

        
        # Coder acquire lock
        lock_resp = await client.post(f"{BASE_URL}/notes/{note_id}/lock", cookies=coder_cookies)
        print(f"Coder Lock acquired: {lock_resp.json()['message']}")
        
        print("\n--- [STEP 10] Coder transition to APPROVED ---")
        app_trans = await client.post(f"{BASE_URL}/notes/{note_id}/status?status=APPROVED", cookies=coder_cookies)
        if app_trans.status_code != 200:
            print(f"Coder transition failed: {app_trans.status_code} - {app_trans.text}")
            return
            
        print(f"Transition result: {app_trans.json()['message']}")
        print(f"Final Status: {app_trans.json()['data']['status']}")


if __name__ == "__main__":
    asyncio.run(simulate())
