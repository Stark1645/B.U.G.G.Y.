import pytest
from backend.app.memory.database import init_db
from backend.app.memory.memory_manager import memory_manager
from backend.app.memory.retrieval import memory_retriever

@pytest.mark.asyncio
async def test_memory_crud():
    await init_db()
    # Create
    item = await memory_manager.set_memory("preference", "preferred_ide", "Antigravity IDE")
    assert item.key == "preferred_ide"
    assert item.value == "Antigravity IDE"

    # Read
    val = await memory_manager.get_memory("preference", "preferred_ide")
    assert val == "Antigravity IDE"

    # Retrieval matching
    matches = await memory_retriever.retrieve_context_for_goal("Open my preferred ide")
    assert any(m["key"] == "preferred_ide" for m in matches)

    # Delete
    deleted = await memory_manager.delete_memory(item.id)
    assert deleted
