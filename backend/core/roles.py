from enum import Enum

class Role(str, Enum):
    ADMIN = "admin"
    DOCTOR = "doctor"
    AUDITOR = "auditor"
    USER = "user"
