from enum import Enum

class Role(str, Enum):
    ADMIN = "admin"
    CLINICIAN = "clinician"
    AUDITOR = "auditor"
    USER = "user"
