import pytest
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.intelligence.intent_engine import intent_engine
from backend.app.agent.orchestrator import orchestrator
from backend.app.agent.task_manager import task_manager
from backend.app.voice.audio_manager import audio_manager
from backend.app.schemas.agent import IntentClassification
from backend.app.schemas.task import TaskPlan, TaskState
from backend.app.memory.database import init_db


@pytest.mark.asyncio
async def test_unsupported_message_and_record_requests_route_to_thinking_reply():
    for phrase in [
        "send a message on whatsapp to Mom saying I am late",
        "send an email to my boss about leave",
        "start recording my screen",
    ]:
        intent = await intent_engine.classify_intent(phrase, use_llm=False)
        assert intent.primary_action == "companion_chat"


@pytest.mark.asyncio
async def test_clarification_question_does_not_spawn_pc_task():
    await init_db()
    clarify_intent = IntentClassification(
        intent_type="CLARIFICATION",
        primary_action="companion_chat",
        requires_clarification=True,
        clarification_prompt="Which folder would you like me to clean, boss?",
    )
    with patch("backend.app.agent.orchestrator.intent_engine.classify_intent", return_value=clarify_intent):
        res = await orchestrator.process_user_goal("clean that folder")
    assert res.mode == "companion"
    assert res.task is None
    assert "which folder" in res.reply_speech.lower()


@pytest.mark.asyncio
async def test_empty_plan_triggers_real_thinking_reply_instead_of_dead_failure():
    await init_db()
    empty_plan = TaskPlan(goal="record my voice note", summary="No recording tool yet", estimated_steps=0, steps=[])
    task = task_manager.create_task("record my voice note")

    async def fake_reply(*args, **kwargs):
        return (
            "I don't have a live voice recording tool enabled yet, boss — I can help draft your notes right now if you tell me what to capture.",
            None,
            {"llm_provider": "gemini", "llm_model": "gemini-2.5-flash", "is_offline_fallback": False},
        )

    with patch("backend.app.agent.orchestrator.planner.create_plan", return_value=empty_plan), patch(
        "backend.app.agent.orchestrator.companion_engine.generate_companion_reply_with_meta",
        side_effect=fake_reply,
    ):
        await orchestrator._run_task_pipeline(task)

    assert task.state == TaskState.COMPLETED
    assert "voice recording tool" in (task.completion_report or "").lower()


def test_voice_output_mode_endpoint_and_muted_override():
    with TestClient(app) as client:
        res = client.get("/api/voice/output-mode")
        assert res.status_code == 200
        data = res.json()
        assert data["output_mode"] in ("voice", "subtitle")
        assert "threshold_percent" in data

    orig = audio_manager.muted
    try:
        audio_manager.muted = True
        st = audio_manager.get_system_volume_status()
        assert st["output_mode"] == "subtitle"
        assert st["is_muted"] is True
    finally:
        audio_manager.muted = orig
