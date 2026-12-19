import pytest
from unittest.mock import patch
from backend.app.agent.planner import planner
from backend.app.agent.verifier import verifier
from backend.app.security.policy_engine import policy_engine
from backend.app.intelligence.intent_engine import intent_engine


@pytest.mark.asyncio
async def test_deterministic_notepad_plan():
    plan = await planner.create_plan("BUGGY, open Notepad")
    assert plan is not None
    assert len(plan.steps) == 1
    assert plan.steps[0].tool_name == "open_application"
    assert plan.steps[0].tool_args["app_name"] == "notepad"
    assert not plan.requires_approval


@pytest.mark.asyncio
async def test_deterministic_chrome_and_whatsapp_plans():
    for phrase, expected_app in [
        ("open chrome", "chrome"),
        ("open google chrome", "google chrome"),
        ("open whatsapp", "whatsapp"),
        ("launch vscode", "vscode"),
    ]:
        intent = await intent_engine.classify_intent(phrase)
        assert intent.primary_action == "open_application"
        assert intent.targets == [expected_app]

        plan = await planner.create_plan(phrase)
        assert len(plan.steps) == 1
        assert plan.steps[0].tool_name == "open_application"
        assert plan.steps[0].tool_args["app_name"] == expected_app

        allowed, _, exe = policy_engine.check_application_permission(expected_app)
        assert allowed is True
        assert exe


@pytest.mark.asyncio
async def test_unknown_goal_never_silently_runs_get_system_info():
    async def fake_fail(*args, **kwargs):
        raise RuntimeError("LLM offline")

    with patch("backend.app.agent.planner.llm_client.generate_structured", side_effect=fake_fail):
        plan = await planner.create_plan("open totally_nonexistent_app_xyz")
    assert plan.steps == []
    assert "couldn't build an execution plan" in plan.summary.lower()


@pytest.mark.asyncio
async def test_deterministic_downloads_clean_plan():
    plan = await planner.create_plan("BUGGY, clean up my Downloads folder")
    assert plan is not None
    assert len(plan.steps) == 2
    assert plan.steps[0].tool_name == "preview_organize_folder"
    assert plan.steps[1].tool_name == "execute_organize_folder"
    assert plan.requires_approval


def test_verifier_resolves_process_hints_for_aliases():
    class FakeProc:
        def __init__(self, name):
            self.info = {"name": name}

    with patch("backend.app.agent.verifier.psutil.process_iter", return_value=[FakeProc("WhatsApp.exe")]):
        ok, notes = verifier.verify_step_outcome(
            "open_application",
            {"app_name": "whatsapp"},
            {"executable": "whatsapp:"},
            "",
        )
        assert ok is True
        assert "WhatsApp.exe" in notes

    with patch("backend.app.agent.verifier.psutil.process_iter", return_value=[FakeProc("chrome.exe")]):
        ok, notes = verifier.verify_step_outcome(
            "open_application",
            {"app_name": "browser"},
            {"executable": "chrome.exe"},
            "",
        )
        assert ok is True
        assert "chrome.exe" in notes
