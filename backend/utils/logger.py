import structlog
import logging
from contextvars import ContextVar

import contextlib
import os
import sys

request_id_ctx: ContextVar[str] = ContextVar("request_id", default="")

@contextlib.contextmanager
def silence_output():
    """Context manager to silence stdout and stderr."""
    with open(os.devnull, "w") as devnull:
        old_stdout = sys.stdout
        old_stderr = sys.stderr
        sys.stdout = devnull
        sys.stderr = devnull
        try:
            yield
        finally:
            sys.stdout = old_stdout
            sys.stderr = old_stderr

def add_request_id(logger, method_name, event_dict):
    req_id = request_id_ctx.get()
    if req_id:
        event_dict["request_id"] = req_id
    return event_dict

class AuthMeFilter(logging.Filter):
    """Filters out expected 401 logs for /auth/me to maintain Zero-Illusion profile."""
    def filter(self, record):
        msg = record.getMessage()
        return not ("GET /api/v1/auth/me" in msg and "401" in msg)

def setup_logger():
    structlog.configure(
        processors=[
            structlog.stdlib.filter_by_level,
            structlog.contextvars.merge_contextvars,
            add_request_id,
            structlog.processors.JSONRenderer()
        ],
        wrapper_class=structlog.stdlib.BoundLogger,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )
    logging.basicConfig(format="%(message)s", level=logging.INFO)
    
    # Apply filter to uvicorn access logs
    logging.getLogger("uvicorn.access").addFilter(AuthMeFilter())
    
    # Suppress noisy HTTP request logs from httpx and urllib3 (fixes 307/404 huggingface logs)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("urllib3").setLevel(logging.WARNING)
    
    # Suppress HuggingFace Hub warnings
    logging.getLogger("huggingface_hub").setLevel(logging.ERROR)
    os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
    os.environ["TOKENIZERS_PARALLELISM"] = "false"

setup_logger()

logger = structlog.get_logger(__name__)
