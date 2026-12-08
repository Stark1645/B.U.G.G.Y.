import pytest
import asyncio
from pathlib import Path
from backend.app.agent.orchestrator import orchestrator
from backend.app.agent.task_manager import task_manager
from backend.app.schemas.task import TaskState
from backend.app.memory.database import init_db
from backend.app.memory.memory_manager import memory_manager
from backend.app.intelligence.llm_client import llm_client
from backend.app.tools.registry import tool_registry

@pytest.mark.asyncio
async def test_acceptance_1_open_notepad():
    """
    TEST 1: User says: 'BUGGY, open Notepad.'
    Expected: Understand command, select registered app tool, launch Notepad, verify it opened, report completion.
    """
    await init_db()
    response = await orchestrator.process_user_goal("BUGGY, open Notepad")
    assert response.state in [TaskState.UNDERSTANDING, TaskState.PLANNING, TaskState.EXECUTING]

    # Wait for execution and verification pipeline
    for _ in range(10):
        await asyncio.sleep(0.5)
        task = task_manager.get_task(response.task_id)
        if task and task.state in [TaskState.COMPLETED, TaskState.FAILED]:
            break

    task = task_manager.get_task(response.task_id)
    assert task is not None
    assert task.state == TaskState.COMPLETED
    assert task.plan.steps[0].tool_name == "open_application"
    assert task.plan.steps[0].verified is True

    # Cleanup: Close Notepad
    await tool_registry.execute_tool("close_application", {"process_name": "notepad.exe", "_user_confirmed": True})

@pytest.mark.asyncio
async def test_acceptance_2_find_java_projects():
    """
    TEST 2: User says: 'BUGGY, find my Java projects.'
    Expected: Search configured directories, identify relevant projects, return actual paths, avoid modifying anything.
    """
    await init_db()
    response = await orchestrator.process_user_goal("BUGGY, find my Java projects")
    for _ in range(10):
        await asyncio.sleep(0.5)
        task = task_manager.get_task(response.task_id)
        if task and task.state in [TaskState.COMPLETED, TaskState.FAILED]:
            break

    task = task_manager.get_task(response.task_id)
    assert task is not None
    assert task.state == TaskState.COMPLETED
    assert task.plan.steps[0].tool_name == "find_projects"
    assert task.plan.steps[0].verified is True

@pytest.mark.asyncio
async def test_acceptance_3_organize_folder():
    """
    TEST 3: User says: 'BUGGY, organise this folder.'
    Expected: Inspect folder, prepare proposed organization, request approval for changes, perform approved operations, verify final result.
    """
    await init_db()
    test_dir = Path("E:/B.U.G.G.Y/data/test_organize_acceptance")
    test_dir.mkdir(parents=True, exist_ok=True)
    # create sample files
    (test_dir / "sample1.txt").write_text("hello document")
    (test_dir / "sample2.py").write_text("print('hello code')")

    try:
        # Step 1: Preview without moving
        preview_res = await tool_registry.execute_tool("preview_organize_folder", {"folder_path": str(test_dir)})
        assert preview_res.success
        assert preview_res.output["total_files_to_organize"] == 2
        assert preview_res.output["requires_user_approval"] is True

        # Files must still be in root (no premature move)
        assert (test_dir / "sample1.txt").exists()
        assert (test_dir / "sample2.py").exists()

        # Step 2: Execute with user confirmation
        exec_res = await tool_registry.execute_tool("execute_organize_folder", {"folder_path": str(test_dir), "_user_confirmed": True})
        assert exec_res.success
        assert exec_res.output["verified"] is True
        assert exec_res.output["moved_count"] == 2

        # Verify new structure
        assert (test_dir / "Documents" / "sample1.txt").exists()
        assert (test_dir / "Code" / "sample2.py").exists()
    finally:
        import shutil
        if test_dir.exists():
            shutil.rmtree(str(test_dir))

@pytest.mark.asyncio
async def test_acceptance_4_cancellation():
    """
    TEST 4: User says: 'BUGGY, cancel.'
    Expected: Stop or safely cancel active task, avoid additional operations, report cancellation status.
    """
    await init_db()
    task = task_manager.create_task("Long running simulation task")
    task_manager.set_task_state(task.task_id, TaskState.EXECUTING, "Simulating...")

    response = await orchestrator.process_user_goal("BUGGY, cancel")
    assert response.state == TaskState.CANCELLED

    updated_task = task_manager.get_task(task.task_id)
    assert updated_task.state == TaskState.CANCELLED

@pytest.mark.asyncio
async def test_acceptance_5_memory_persistence():
    """
    TEST 5: User asks BUGGY to restart after previous session.
    Expected: Load persistent memory, retrieve relevant task history, resume safely.
    """
    await init_db()
    await memory_manager.save_task_record(
        task_id="task_prior_session_1",
        goal="Organize development workspace",
        state="COMPLETED",
        report="Successfully verified workspace"
    )

    history = await memory_manager.get_task_history(limit=50)
    matched = [h for h in history if h["task_id"] == "task_prior_session_1"]
    assert len(matched) == 1
    assert matched[0]["goal"] == "Organize development workspace"
    assert matched[0]["state"] == "COMPLETED"

@pytest.mark.asyncio
async def test_acceptance_6_voice_flow():
    """
    TEST 6: User speaks a command.
    Expected: Recognize command, create agent task, execute permitted action, respond.
    """
    await init_db()
    # User speaks command with wake word
    from backend.app.voice.wake_word import wake_word_detector
    spoken_text = "Hey BUGGY, system info"
    detected, cmd = wake_word_detector.detect(spoken_text)
    assert detected is True
    assert cmd == "system info"

    response = await orchestrator.process_user_goal(cmd, source="voice")
    assert response.reply_speech is not None
    assert response.task_id is not None

@pytest.mark.asyncio
async def test_acceptance_7_ollama_unavailable_handling():
    """
    TEST 7: Ollama becomes unavailable.
    Expected: Detect failure, stop dependent model operations, preserve task state, explain problem.
    """
    from backend.app.intelligence.llm_client import LLMClient
    bad_client = LLMClient(base_url="http://127.0.0.1:99999", timeout=1.0)
    health = await bad_client.check_health()
    assert health["online"] is False
    assert health["model_loaded"] is False

@pytest.mark.asyncio
async def test_acceptance_8_voice_studio_and_neural_synthesis():
    """
    TEST 8: Voice Studio Catalog & Natural AI Speech Synthesis.
    Expected: Catalog returned, active voice selection saved to SQLite, speech audio synthesized.
    """
    from backend.app.voice.text_to_speech import tts_manager, VOICE_CATALOG
    catalog = tts_manager.get_catalog()
    assert len(catalog) >= 5

    # Select Christopher (JARVIS style)
    await tts_manager.set_current_voice_id("en-US-ChristopherNeural")
    curr = await tts_manager.get_current_voice_id()
    assert curr == "en-US-ChristopherNeural"

    # Synthesize test audio
    audio = await tts_manager.synthesize("At your service, boss.", "en-US-ChristopherNeural")
    assert len(audio) > 1000  # Valid MP3 audio payload returned
