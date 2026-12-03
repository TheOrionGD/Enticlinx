"""Services package for Enticlinx.

This init file is intentionally minimal. It exposes submodules as attributes
so that monkeypatching by string path (e.g., services.gemini_service) works
in tests that rely on module-level patching behavior.
"""

from . import groq_service  # noqa: F401
from . import ai_chat_service  # noqa: F401
from . import clinical_assistant_service  # noqa: F401
from . import ai_pipeline  # noqa: F401
from . import analytics_service  # noqa: F401
from . import audit_service  # noqa: F401
from . import auth_service  # noqa: F401
from . import dashboard_service  # noqa: F401
from . import extraction_service  # noqa: F401
from . import icd_service  # noqa: F401
from . import job_service  # noqa: F401
from . import llm_cache_service  # noqa: F401
from . import llm_extraction_service  # noqa: F401
from . import note_service  # noqa: F401
from . import rate_limiter_service  # noqa: F401
from . import settings_service  # noqa: F401
from . import static_data_service  # noqa: F401
from . import user_service  # noqa: F401
