import pytest
from pathlib import Path
from backend.app.schemas.task import PermissionLevel
from backend.app.security.policy_engine import policy_engine

def test_permitted_paths():
    permitted = Path(r"E:\B.U.G.G.Y")
    assert policy_engine.is_path_permitted(permitted)
    assert policy_engine.is_path_permitted(permitted / "backend" / "app")
    
    unpermitted = Path(r"C:\Windows\System32")
    assert not policy_engine.is_path_permitted(unpermitted)

def test_application_allowlist():
    allowed, _, exe = policy_engine.check_application_permission("notepad")
    assert allowed
    assert exe == "notepad.exe"

    allowed, _, _ = policy_engine.check_application_permission("calc")
    assert allowed

    disallowed, msg, _ = policy_engine.check_application_permission("malicious_malware.exe")
    assert not disallowed

def test_risk_classification():
    lvl, _ = policy_engine.evaluate_tool_permission("permanent_delete", {})
    assert lvl == PermissionLevel.LEVEL_3_SAFEGUARD

    lvl, _ = policy_engine.evaluate_tool_permission("execute_organize_folder", {})
    assert lvl == PermissionLevel.LEVEL_2_CONFIRMATION

    lvl, _ = policy_engine.evaluate_tool_permission("get_system_info", {})
    assert lvl == PermissionLevel.LEVEL_1_AUTONOMOUS
