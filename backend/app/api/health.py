import shutil
import psutil
from fastapi import APIRouter
from backend.app.schemas.agent import SystemHealth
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
    ollama_info = await llm_client.check_health()
    mem = psutil.virtual_memory()
    memories = await memory_manager.list_memories()
    batt = psutil.sensors_battery()

    return SystemHealth(
        status="healthy" if ollama_info["online"] else "degraded (ollama offline)",
        ollama_online=ollama_info["online"],
        ollama_model_loaded=ollama_info["model_loaded"],
        model_name=settings.OLLAMA_MODEL,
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
