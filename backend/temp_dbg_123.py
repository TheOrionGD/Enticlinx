import asyncio
from tests.conftest import FakeDatabase
from bson import ObjectId
from services.job_service import atomic_transition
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
    res = await atomic_transition('stuck_job_123', JobStatus.PENDING, JobStatus.PROCESSING)
    print('atomic_transition result', res)
    updated = await db.jobs.find_one({'job_id': 'stuck_job_123'})
    print('updated status', updated['status'])

asyncio.run(main())
