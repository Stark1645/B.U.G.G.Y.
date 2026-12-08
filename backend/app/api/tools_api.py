from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from backend.app.config import settings
from backend.app.security.permissions import ALLOWLISTED_APPLICATIONS
from backend.app.tools.registry import tool_registry

router = APIRouter(prefix="/tools", tags=["Tools"])


class AppLaunchRequest(BaseModel):
    app_name: str


@router.get("/apps")
async def get_apps_overview():
    running_res = await tool_registry.execute_tool("list_running_applications", {})
    return {
        "allowlisted_apps": sorted(
            list({k for k in ALLOWLISTED_APPLICATIONS.keys() if not k.endswith(".exe")})
        ),
        "running_processes": running_res.output if running_res.success else [],
    }


@router.post("/apps/launch")
async def launch_allowlisted_app(req: AppLaunchRequest):
    res = await tool_registry.execute_tool("open_application", {"app_name": req.app_name})
    if not res.success:
        raise HTTPException(status_code=400, detail=res.error or "Failed to launch application")
    return res.output


@router.get("/files/inspect")
async def inspect_permitted_directory(path: Optional[str] = None):
    target = path or str(settings.permitted_dirs_list[0])
    res = await tool_registry.execute_tool("inspect_directory", {"directory_path": target})
    if not res.success:
        raise HTTPException(status_code=400, detail=res.error or "Directory inspection failed")
    return {
        "permitted_directories": [str(p) for p in settings.permitted_dirs_list],
        "inspection": res.output,
    }


@router.get("/files/search")
async def search_permitted_files(query: str, path: Optional[str] = None):
    if not query.strip():
        raise HTTPException(status_code=400, detail="Search query cannot be empty.")
    res = await tool_registry.execute_tool("find_files", {"query": query.strip(), "search_path": path})
    if not res.success:
        raise HTTPException(status_code=400, detail=res.error or "File search failed")
    return res.output
