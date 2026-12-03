import asyncio
import sys
sys.path.append('e:\\PROJECTS\\Enticlinx\\Backend')

from services.ai_pipeline import get_pipeline_async

async def test():
    p = await get_pipeline_async()
    res = await p.process_note('Patient has severe headache and chest pain')
    import pprint
    pprint.pprint(res)

asyncio.run(test())
