import pytest
from core.roles import can_transition, Role, SYSTEM_ACTOR_AI

def test_fsm_nurse_trigger():
    """Nurse can move DRAFT to PROCESSING (as owner of the trigger)."""
    assert can_transition(Role.NURSE, "DRAFT", "PROCESSING") is True
    
def test_fsm_system_completion():
    """System can move PROCESSING to REVIEWED."""
    assert can_transition(None, "PROCESSING", "REVIEWED", is_system=True) is True

def test_fsm_doctor_audit_submission():
    """Doctor can move REVIEWED to AUDITED."""
    assert can_transition(Role.DOCTOR, "REVIEWED", "AUDITED") is True

def test_fsm_auditor_approval():
    """Auditor can move AUDITED to APPROVED."""
    assert can_transition(Role.AUDITOR, "AUDITED", "APPROVED") is True

def test_fsm_invalid_jump():
    """Nurse cannot jump from DRAFT to AUDITED."""
    assert can_transition(Role.NURSE, "DRAFT", "AUDITED") is False

def test_fsm_doctor_rejection():
    """Doctor cannot move AUDITED to APPROVED (Only Auditor can)."""
    assert can_transition(Role.DOCTOR, "AUDITED", "APPROVED") is False
