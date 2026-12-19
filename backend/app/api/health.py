import shutil
import psutil
from fastapi import APIRouter
from backend.app.schemas.agent import SystemHealth, LLMStatusResponse
from backend.app.intelligence.llm_client import llm_client
from backend.app.agent.task_manager import task_manager
from backend.app.memory.memory_manager import memory_manager
from backend.app.config import settings

router = APIRouter(prefix="/health", tags=["Health"])


def _disk_percent(drive: str) -> float:
    try:
        total, used, _ = shutil.disk_usage(drive)
        return round((used / total) * 100, 1) if total else 0.0
    except Exception:
        return 0.0


@router.get("", response_model=SystemHealth)
async def get_system_health():
    llm_info = await llm_client.check_health()
    mem = psutil.virtual_memory()
    memories = await memory_manager.list_memories()
    batt = psutil.sensors_battery()

    llm_online = bool(llm_info.get("llm_online", llm_info["online"]))
    llm_mode = llm_info.get("llm_mode", "local" if llm_info["online"] else "offline")
    llm_provider = llm_info.get("llm_provider", "ollama")
    active_model = llm_info.get("active_model", settings.OLLAMA_MODEL)

    if llm_online:
        status_str = "healthy"
    elif llm_info["online"]:
        status_str = "degraded (model not loaded)"
    else:
        status_str = "degraded (llm offline)"

    return SystemHealth(
        status=status_str,
        ollama_online=llm_info["online"],
        ollama_model_loaded=llm_info["model_loaded"],
        model_name=active_model,
        llm_provider=llm_provider,
        llm_online=llm_online,
        llm_mode=llm_mode,
        configured_providers=llm_info.get("configured_providers", ["ollama"]),
        fast_model=llm_info.get("fast_model"),
        reasoning_model=llm_info.get("reasoning_model"),
        active_tasks_count=1 if task_manager.get_active_task() else 0,
        memory_records_count=len(memories),
        cpu_percent=round(psutil.cpu_percent(interval=None), 1),
        ram_used_gb=round(mem.used / (1024**3), 2),
        ram_total_gb=round(mem.total / (1024**3), 2),
        ram_percent=round(mem.percent, 1),
        disk_c_percent=_disk_percent("C:\\"),
        disk_e_percent=_disk_percent("E:\\"),
        battery_percent=int(batt.percent) if batt else None,
        battery_plugged=bool(batt.power_plugged) if batt else None,
    )


@router.get("/llm", response_model=LLMStatusResponse)
async def get_llm_status():
    return await llm_client.get_provider_status()
