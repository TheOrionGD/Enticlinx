class WorkflowStatus:
    CREATED = "CREATED"
    AI_PROCESSED = "AI_PROCESSED"
    DOCTOR_REVIEW = "DOCTOR_REVIEW"
    AUDIT = "AUDIT"
    FINALIZED = "FINALIZED"
    ERROR = "ERROR"

    _HIERARCHY = [CREATED, AI_PROCESSED, DOCTOR_REVIEW, AUDIT, FINALIZED]

    @classmethod
    def get_next(cls, current: str) -> str | None:
        try:
            idx = cls._HIERARCHY.index(current)
            if idx + 1 < len(cls._HIERARCHY):
                return cls._HIERARCHY[idx + 1]
        except ValueError:
            pass
        return None
