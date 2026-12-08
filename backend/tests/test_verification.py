import pytest
from pathlib import Path
from backend.app.agent.verifier import verifier

def test_verify_safe_create_directory():
    dir_path = Path("E:/B.U.G.G.Y/data")
    ok, notes = verifier.verify_step_outcome(
        tool_name="safe_create_directory",
        tool_args={"directory_path": str(dir_path)},
        tool_output={"status": "created"},
        verification_method="Check os.path.exists and is_dir"
    )
    assert ok
    assert "Verified that directory exists" in notes

def test_verify_nonexistent_directory_fails():
    dir_path = Path("E:/B.U.G.G.Y/data/nonexistent_dummy_xyz123")
    ok, notes = verifier.verify_step_outcome(
        tool_name="safe_create_directory",
        tool_args={"directory_path": str(dir_path)},
        tool_output={"status": "created"},
        verification_method="Check os.path.exists and is_dir"
    )
    assert not ok
    assert "Verification failed" in notes
