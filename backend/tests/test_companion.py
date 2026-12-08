import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.agent.orchestrator import orchestrator
from backend.app.intelligence.companion import companion_engine
from backend.app.memory.database import init_db
from backend.app.memory.memory_manager import memory_manager
from backend.app.schemas.task import TaskState


@pytest.mark.asyncio
async def test_companion_chat_does_not_spawn_pc_task():
    await init_db()
    res = await orchestrator.process_user_goal("Hey BUGGY, feeling lonely and tired today")
    assert res.mode == "companion"
    assert res.state == TaskState.COMPLETED
    assert res.task is None
    assert res.reply_speech and len(res.reply_speech) > 10


@pytest.mark.asyncio
async def test_companion_learns_and_recalls_personal_memory():
    await init_db()
    res = await orchestrator.process_user_goal("My name is Guru and I am working on my AI companion")
    assert res.mode == "companion"
    assert any("Name: Guru" in item for item in res.learned_memories)
    assert any("Current focus:" in item for item in res.learned_memories)

    stored_name = await memory_manager.get_memory("profile", "name")
    assert stored_name == "Guru"

    greeting = await companion_engine.generate_greeting()
    assert "Guru" in greeting["greeting"]

    # Clean up test memory entries
    mems = await memory_manager.list_memories()
    for m in mems:
        if m["key"] in ("name", "current_focus", "latest_mood"):
            await memory_manager.delete_memory(m["id"])


@pytest.mark.asyncio
async def test_companion_privacy_guard_skips_secrets():
    await init_db()
    learned = await companion_engine.extract_and_save_memories("My password is SuperSecret123 and my API key is sk-12345")
    assert learned == []


def test_companion_api_endpoints():
    with TestClient(app) as client:
        g = client.get("/api/companion/greeting")
        assert g.status_code == 200
        assert "greeting" in g.json()

        c = client.get("/api/companion/checkin")
        assert c.status_code == 200
        assert "message" in c.json()

        h = client.get("/api/companion/history")
        assert h.status_code == 200
        assert "messages" in h.json()

        p = client.get("/api/companion/profile")
        assert p.status_code == 200
        assert "profile" in p.json()

        apps = client.get("/api/tools/apps")
        assert apps.status_code == 200
        assert "allowlisted_apps" in apps.json()
        assert "notepad" in apps.json()["allowlisted_apps"]

        files = client.get("/api/tools/files/inspect")
        assert files.status_code == 200
        assert "inspection" in files.json()

        health = client.get("/api/health")
        assert health.status_code == 200
        h_json = health.json()
        assert "ram_percent" in h_json
        assert "disk_c_percent" in h_json
