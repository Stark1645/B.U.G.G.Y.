import pytest
import os
from pathlib import Path
from backend.app.tools.registry import tool_registry
from backend.app.tools import *

@pytest.mark.asyncio
async def test_get_system_info():
    result = await tool_registry.execute_tool("get_system_info", {})
    assert result.success
    assert "cpu_percent" in result.output
    assert "ram" in result.output
    assert "disks" in result.output

@pytest.mark.asyncio
async def test_safe_create_directory():
    test_dir = Path("E:/B.U.G.G.Y/data/test_created_dir")
    try:
        result = await tool_registry.execute_tool("safe_create_directory", {"directory_path": str(test_dir)})
        assert result.success
        assert test_dir.exists()
        assert test_dir.is_dir()
    finally:
        if test_dir.exists():
            test_dir.rmdir()

@pytest.mark.asyncio
async def test_find_files():
    result = await tool_registry.execute_tool("find_files", {"query": "requirements.txt", "search_path": "E:/B.U.G.G.Y"})
    assert result.success
    assert result.output["count"] >= 1

@pytest.mark.asyncio
async def test_inspect_directory():
    result = await tool_registry.execute_tool("inspect_directory", {"directory_path": "E:/B.U.G.G.Y"})
    assert result.success
    assert result.output["total_files"] > 0
