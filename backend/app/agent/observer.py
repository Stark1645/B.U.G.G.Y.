import psutil
from typing import Dict, Any

class StateObserver:
    @classmethod
    def capture_snapshot(cls) -> Dict[str, Any]:
        mem = psutil.virtual_memory()
        return {
            "cpu_percent": psutil.cpu_percent(interval=None),
            "ram_used_gb": round(mem.used / (1024**3), 2),
            "process_count": len(psutil.pids())
        }

    @classmethod
    def compute_delta(cls, before: Dict[str, Any], after: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "ram_delta_gb": round(after.get("ram_used_gb", 0) - before.get("ram_used_gb", 0), 2),
            "process_delta": after.get("process_count", 0) - before.get("process_count", 0)
        }

observer = StateObserver()
