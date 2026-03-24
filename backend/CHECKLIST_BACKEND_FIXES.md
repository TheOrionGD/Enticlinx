# EntityEase Backend Rectification Checklist

Use after running `python api_tester.py` to identify issues.

## 🔴 Critical (500 Errors)
- [ ] **Jobs /{job_id} 500**: 
  - Check `services/job_service.py` & `routes/jobs.py`
  - Debug: Add try/except in `get_job_status`, log job_id not found
  - Verify MongoDB `jobs` collection indexes (database/indexes.py)
  - Seed demo jobs: Run `python seed_and_verify.py --seed-jobs`

## 🟡 Warnings (404 No Data)
- [ ] **Notes/extractions/jobs 404**: Run full seeder
  ```
  cd Backend
  python seed_and_verify.py --seed-all
  ```
- [ ] **Verify data**: `python seed_and_verify.py --verify`

## 🟠 Config/Infra
- [ ] **Redis connected?** Check logs for Redis errors (docker-compose.yml)
  ```
  docker-compose logs redis
  celery -A worker.celery_app worker --loglevel=info  # Background jobs
  ```
- [ ] **MongoDB indexes**: 
  ```
  python -c \"from database.indexes import create_indexes; import asyncio; asyncio.run(create_indexes())\"
  ```
- [ ] **Firebase Admin**: Verify `serviceAccountKey.json` permissions

## 🟢 Expected (Clinician Token)
- [ ] **403 Admin/Audit**: ✅ Normal (use admin token to test)
- [ ] **200 Health/Auth**: ✅ Core working

## 🧪 Full Test Matrix
```
# Clinician (current)
python api_tester.py --token $(python -m utils.test_token_generator --role clinician | jq -r .firebase_token)

# Admin
python api_tester.py --token $(python -m utils.test_token_generator --role admin | jq -r .firebase_token)
```

## 📈 Expected Results Post-Fix
```
✅ PASS: 15/22 endpoints
⚠️ 404: 0 (data seeded)
🔥 500: 0 (jobs fixed)
⚠️ 403: 5 (admin-only, expected)
```

**Next**: Run tester → Check failures → Fix → Re-run → ✅ Done!

