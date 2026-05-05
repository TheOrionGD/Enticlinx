"""
Event loop management utilities for Celery workers.

This module provides a safe way to run async code from sync Celery tasks
without creating/destroying event loops repeatedly, which breaks connection
pooling for database drivers (Motor, asyncpg, etc.).

Pattern: Each worker process maintains ONE event loop for its lifetime.
All async tasks run on that same loop with proper connection reuse.
"""

import asyncio
import threading
import structlog
from typing import Any, Coroutine, Optional

logger = structlog.get_logger(__name__)

# Single worker loop running in its own thread
_worker_loop: Optional[asyncio.AbstractEventLoop] = None
_worker_thread: Optional[threading.Thread] = None
_worker_loop_started = threading.Event()
_loop_lock = threading.Lock()

def _run_worker_loop(loop: asyncio.AbstractEventLoop) -> None:
    """Run the worker event loop on a dedicated background thread."""
    asyncio.set_event_loop(loop)
    _worker_loop_started.set()
    loop.run_forever()


def get_or_create_worker_loop() -> asyncio.AbstractEventLoop:
    """
    Get the existing event loop for this worker, or create one if none exists.
    
    In a Celery prefork pool, each worker process gets its own loop.
    The loop is created once and reused for all tasks in that process.
    """
    global _worker_loop, _worker_thread

    with _loop_lock:
        if _worker_loop is None or _worker_loop.is_closed():
            logger.info("Creating persistent event loop for Celery worker")
            _worker_loop = asyncio.new_event_loop()
            _worker_loop_started.clear()
            _worker_thread = threading.Thread(
                target=_run_worker_loop,
                args=(_worker_loop,),
                daemon=True,
                name="EntityEaseWorkerLoop"
            )
            _worker_thread.start()
            _worker_loop_started.wait(timeout=5)

        return _worker_loop


def run_async_in_worker_loop(coro: Coroutine[Any, Any, Any]) -> Any:
    """
    Run an async coroutine on the worker's persistent event loop.
    
    CRITICAL: Never uses asyncio.run () inside tasks, as it creates a new event loop
    and breaks MongoDB Motor client bindings. Only uses the persistent worker loop.
    """
    loop = get_or_create_worker_loop()

    try:
        try:
            current_loop = asyncio.get_running_loop()
            if current_loop == loop:
                logger.error(
                    "CRITICAL: Attempted to run coroutine on same loop that is already running",
                    current_loop=id(current_loop),
                    worker_loop=id(loop)
                )
                raise RuntimeError(
                    "Cannot run coroutine on the same already-running worker loop. "
                    "This indicates improper worker configuration."
                )
        except RuntimeError:
            current_loop = None

        if loop.is_running():
            logger.debug("Loop is running in another thread, using threadsafe call")
            future = asyncio.run_coroutine_threadsafe(coro, loop)
            return future.result()
        else:
            return loop.run_until_complete(coro)
    except Exception as e:
        logger.error(
            "Error running async task in worker loop",
            error=str(e),
            error_type=type(e).__name__
        )
        raise


def run_async_with_mongo(coro: Coroutine[Any, Any, Any], close_after: bool = False) -> Any:
    """
    Run an async coroutine with guaranteed MongoDB connection management.
    
    This wrapper ensures:
    1. MongoDB connection is established before running
    2. Connection is optionally closed after (defaults to False for persistence)
    
    Args:
        coro: The async coroutine to execute
        close_after: If True, closes the connection after execution. 
                    Default is False to maintain persistent worker pool.
    """
    async def wrapped():
        from database.mongodb import connect_to_mongo, close_mongo_connection
        await connect_to_mongo()
        try:
            return await coro
        finally:
            if close_after:
                await close_mongo_connection()
    
    return run_async_in_worker_loop(wrapped())


def worker_loop_is_running() -> bool:
    """Check if the worker event loop is running."""
    global _worker_loop
    return _worker_loop is not None and _worker_loop.is_running()


def close_worker_loop() -> None:
    """
    Close the worker event loop gracefully.
    
    Called during worker shutdown to ensure proper cleanup.
    """
    global _worker_loop, _worker_thread
    with _loop_lock:
        if _worker_loop and not _worker_loop.is_closed():
            logger.info("Closing persistent event loop")
            _worker_loop.call_soon_threadsafe(_worker_loop.stop)
            if _worker_thread and _worker_thread.is_alive():
                _worker_thread.join(timeout=5)
            _worker_loop.close()
            _worker_loop = None
            _worker_thread = None
