import json
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.config import settings
from backend.app.intelligence.llm_client import LLMClient
from backend.app.intelligence.companion import companion_engine
from backend.app.schemas.agent import CompanionReplyOutput
from backend.app.memory.database import init_db


def test_provider_routing_auto_and_privacy_killswitch(monkeypatch):
    client = LLMClient()
    monkeypatch.setattr(settings, "LLM_PROVIDER", "auto")
    monkeypatch.setattr(settings, "LLM_CLOUD_ENABLED", True)
    monkeypatch.setattr(settings, "LLM_ALLOW_FALLBACK", True)
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-gem-key")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "test-oai-key")
    monkeypatch.setattr(settings, "ANTHROPIC_API_KEY", "")
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "")

    assert client.resolve_candidate_providers("chat") == ["gemini", "openai", "ollama"]

    # Explicit provider moves it to the front
    monkeypatch.setattr(settings, "LLM_PROVIDER", "openai")
    assert client.resolve_candidate_providers("reasoning") == ["openai", "gemini", "ollama"]

    # Privacy kill-switch restricts strictly to local ollama
    monkeypatch.setattr(settings, "LLM_CLOUD_ENABLED", False)
    assert client.resolve_candidate_providers("chat") == ["ollama"]


def test_role_based_model_resolution(monkeypatch):
    client = LLMClient()
    monkeypatch.setattr(settings, "LLM_FAST_MODEL", "")
    monkeypatch.setattr(settings, "LLM_REASONING_MODEL", "")
    assert client.resolve_model("gemini", "fast") == settings.GEMINI_MODEL
    assert client.resolve_model("gemini", "reasoning") == settings.GEMINI_REASONING_MODEL

    monkeypatch.setattr(settings, "LLM_FAST_MODEL", "custom-fast")
    monkeypatch.setattr(settings, "LLM_REASONING_MODEL", "custom-think")
    assert client.resolve_model("gemini", "fast") == "custom-fast"
    assert client.resolve_model("gemini", "planning") == "custom-think"
    assert client.resolve_model("ollama", "fast") == settings.OLLAMA_MODEL


@pytest.mark.asyncio
async def test_explicit_ollama_url_stays_isolated(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-gem-key")
    monkeypatch.setattr(settings, "LLM_CLOUD_ENABLED", True)
    isolated = LLMClient(base_url="http://127.0.0.1:99999", timeout=1.0)
    assert isolated.resolve_candidate_providers("chat") == ["ollama"]
    health = await isolated.check_health()
    assert health["online"] is False
    assert health["model_loaded"] is False


@pytest.mark.asyncio
async def test_chat_with_meta_falls_back_cleanly(monkeypatch):
    client = LLMClient()
    monkeypatch.setattr(settings, "LLM_PROVIDER", "auto")
    monkeypatch.setattr(settings, "LLM_CLOUD_ENABLED", True)
    monkeypatch.setattr(settings, "LLM_ALLOW_FALLBACK", True)
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-gem")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "fake-oai")
    monkeypatch.setattr(settings, "ANTHROPIC_API_KEY", "")
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "")

    calls = []

    async def fake_dispatch(provider, model, **kwargs):
        calls.append((provider, model))
        if provider == "gemini":
            raise RuntimeError("rate limited")
        return '{"reply": "Fallback worked cleanly!"}'

    monkeypatch.setattr(client, "_dispatch_chat", fake_dispatch)
    parsed, meta, raw = await client.chat_structured(
        messages=[{"role": "user", "content": "hi"}],
        schema_model=CompanionReplyOutput,
        task_type="chat",
    )
    assert parsed is not None
    assert parsed.reply == "Fallback worked cleanly!"
    assert meta.provider == "openai"
    assert meta.used_fallback is True
    assert meta.offline is False
    assert [c[0] for c in calls] == ["gemini", "openai"]
    assert '"reply"' in raw


@pytest.mark.asyncio
async def test_companion_preserves_plain_text_llm_prose(monkeypatch):
    await init_db()
    from backend.app.intelligence import companion as comp_mod

    async def fake_structured(*args, **kwargs):
        from backend.app.intelligence.llm_client import LLMResultMeta
        return None, LLMResultMeta(provider="gemini", model="gemini-2.5-flash", latency_ms=120), "Here is a thoughtful suggestion for you!"

    monkeypatch.setattr(comp_mod.llm_client, "chat_structured", fake_structured)
    reply, _, meta = await companion_engine.generate_companion_reply_with_meta("Give me a study tip")
    assert reply == "Here is a thoughtful suggestion for you!"
    assert meta["is_offline_fallback"] is False
    assert meta["llm_provider"] == "gemini"


def test_llm_status_endpoint_never_leaks_secrets(monkeypatch):
    secret = "sk-TOP-SECRET-DO-NOT-EXPOSE-12345"
    monkeypatch.setattr(settings, "OPENAI_API_KEY", secret)
    monkeypatch.setattr(settings, "LLM_CLOUD_ENABLED", True)
    with TestClient(app) as client:
        res = client.get("/api/health/llm")
        assert res.status_code == 200
        text = res.text
        assert secret not in text
        data = res.json()
        assert "providers" in data
        assert "openai" in data["configured_providers"]

        h = client.get("/api/health")
        assert h.status_code == 200
        hj = h.json()
        assert "llm_provider" in hj
        assert "llm_mode" in hj
        assert "configured_providers" in hj


def test_companion_stream_endpoint_emits_sse_events():
    with TestClient(app) as client:
        with client.stream("POST", "/api/companion/stream", json={"message": "Hey BUGGY, quick check", "source": "text"}) as resp:
            assert resp.status_code == 200
            assert "text/event-stream" in resp.headers.get("content-type", "")
            events = []
            for line in resp.iter_lines():
                if line.startswith("data:"):
                    events.append(json.loads(line[5:].strip()))
            types = [e.get("type") for e in events]
            assert "meta" in types
            assert "delta" in types
            assert "done" in types
