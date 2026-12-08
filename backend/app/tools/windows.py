import platform
import shutil
import psutil
from typing import Dict, Any, List
from backend.app.tools.registry import tool_registry
from backend.app.schemas.task import PermissionLevel

@tool_registry.register(
    name="get_system_info",
    description="Gathers comprehensive Windows system information including CPU, RAM, disk storage, and host details.",
    parameters={},
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Current system metrics and environment info.",
    verification_method="Immediate inspection from psutil."
)
def get_system_info(**kwargs) -> Dict[str, Any]:
    mem = psutil.virtual_memory()
    disks = {}
    for drive in ["C:\\", "E:\\"]:
        try:
            total, used, free = shutil.disk_usage(drive)
            disks[drive] = {
                "total_gb": round(total / (1024**3), 2),
                "used_gb": round(used / (1024**3), 2),
                "free_gb": round(free / (1024**3), 2),
                "percent_used": round((used / total) * 100, 1),
            }
        except Exception:
            continue

    return {
        "os": platform.platform(),
        "processor": platform.processor(),
        "cpu_count_logical": psutil.cpu_count(logical=True),
        "cpu_count_physical": psutil.cpu_count(logical=False),
        "cpu_percent": psutil.cpu_percent(interval=0.5),
        "ram": {
            "total_gb": round(mem.total / (1024**3), 2),
            "available_gb": round(mem.available / (1024**3), 2),
            "used_gb": round(mem.used / (1024**3), 2),
            "percent": mem.percent,
        },
        "disks": disks,
        "python_version": platform.python_version(),
    }

@tool_registry.register(
    name="list_active_windows",
    description="Inspects active processes and windows running on the user's desktop.",
    parameters={},
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="List of active processes with window presence.",
    verification_method="Process table query via psutil."
)
def list_active_windows(**kwargs) -> List[Dict[str, Any]]:
    active = []
    for proc in psutil.process_iter(['pid', 'name', 'status']):
        try:
            name = proc.info['name']
            if name.lower().endswith('.exe') and proc.info['status'] == psutil.STATUS_RUNNING:
                active.append({
                    "pid": proc.info['pid'],
                    "name": name,
                    "status": proc.info['status']
                })
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    return active[:30]
