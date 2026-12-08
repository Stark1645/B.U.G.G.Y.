import pytest
from backend.app.agent.planner import planner

@pytest.mark.asyncio
async def test_deterministic_notepad_plan():
    plan = await planner.create_plan("BUGGY, open Notepad")
    assert plan is not None
    assert len(plan.steps) == 1
    assert plan.steps[0].tool_name == "open_application"
    assert plan.steps[0].tool_args["app_name"] == "notepad"
    assert not plan.requires_approval

@pytest.mark.asyncio
async def test_deterministic_downloads_clean_plan():
    plan = await planner.create_plan("BUGGY, clean up my Downloads folder")
    assert plan is not None
    assert len(plan.steps) == 2
    assert plan.steps[0].tool_name == "preview_organize_folder"
    assert plan.steps[1].tool_name == "execute_organize_folder"
    assert plan.requires_approval
