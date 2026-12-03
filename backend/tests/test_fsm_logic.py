import pytest
from core.roles import can_transition, Role, SYSTEM_ACTOR_AI

def test_fsm_nurse_trigger():
    """Nurse can move CREATED to PROCESSING."""
    assert can_transition(Role.NURSE, "CREATED", "PROCESSING") is True
    
def test_fsm_system_completion():
    """System can move PROCESSING to AI_PROCESSED."""
    assert can_transition(None, "PROCESSING", "AI_PROCESSED", is_system=True) is True

def test_fsm_doctor_audit_submission():
    """Doctor can move DOCTOR_REVIEW to AUDIT."""
    assert can_transition(Role.DOCTOR, "DOCTOR_REVIEW", "AUDIT") is True

def test_fsm_auditor_finalize():
    """Auditor can move AUDIT to FINALIZED."""
    assert can_transition(Role.AUDITOR, "AUDIT", "FINALIZED") is True

def test_fsm_invalid_jump():
    """Nurse cannot jump from CREATED to FINALIZED."""
    assert can_transition(Role.NURSE, "CREATED", "FINALIZED") is False

def test_fsm_doctor_rejection_to_created():
    """Doctor can reject back to CREATED."""
    assert can_transition(Role.DOCTOR, "DOCTOR_REVIEW", "CREATED") is True

def test_fsm_system_error():
    """System can move PROCESSING to ERROR."""
    assert can_transition(None, "PROCESSING", "ERROR", is_system=True) is True

