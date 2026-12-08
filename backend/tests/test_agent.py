import pytest
import asyncio
from backend.app.agent.orchestrator import orchestrator
from backend.app.agent.task_manager import task_manager
from backend.app.schemas.task import TaskState

@pytest.mark.asyncio
async def test_agent_cancel_active_task():
    task = task_manager.create_task("Long running simulation")
    task_manager.set_task_state(task.task_id, TaskState.EXECUTING, "Running...")

    # Issue cancellation
    response = await orchestrator.process_user_goal("BUGGY, cancel")
    assert response.state == TaskState.CANCELLED

    # Check task record
    t = task_manager.get_task(task.task_id)
    assert t.state == TaskState.CANCELLED

@pytest.mark.asyncio
async def test_agent_emergency_stop():
    task = task_manager.create_task("Another active operation")
    task_manager.set_task_state(task.task_id, TaskState.EXECUTING, "Running...")

    task_manager.emergency_stop()
    t = task_manager.get_task(task.task_id)
    assert t.state == TaskState.CANCELLED
