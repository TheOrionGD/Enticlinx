import asyncio
import traceback
from tests.conftest import FakeDatabase
from bson import ObjectId
from services.job_service import JobService
from models.job import JobStatus

async def main():
    db = FakeDatabase()
    job = {
        '_id': ObjectId(),
        'job_id': 'stuck_job_123',
        'status': JobStatus.PENDING,
        'note_id': 'note123',
        'user_id': 'test@example.com',
        'created_at': None,
        'updated_at': None
    }
    await db.jobs.insert_one(job)
    try:
        res = await JobService.atomic_transition('stuck_job_123', JobStatus.PENDING, JobStatus.PROCESSING)
        print('atomic_transition result', res)
    except Exception as e:
        print('exception', type(e), e)
        traceback.print_exc()
    updated = await db.jobs.find_one({'job_id': 'stuck_job_123'})
    print('updated status', updated['status'])

asyncio.run(main())
