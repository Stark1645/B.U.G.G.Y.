import subprocess
import time
import psutil
from typing import Dict, Any, List
from backend.app.tools.registry import tool_registry
from backend.app.tools.schemas import ToolParameter
from backend.app.schemas.task import PermissionLevel
from backend.app.security.policy_engine import policy_engine

@tool_registry.register(
    name="open_application",
    description="Opens an approved Windows application (such as Notepad, Calculator, Explorer, VS Code, Browser, etc.).",
    parameters={
        "app_name": ToolParameter(
            name="app_name",
            type="string",
            description="Name or alias of the application to launch (e.g., 'notepad', 'calc', 'explorer', 'code')"
        )
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Process is launched and running on the system.",
    verification_method="Verify running process using psutil within 5 seconds."
)
def open_application(app_name: str, **kwargs) -> Dict[str, Any]:
    allowed, msg, executable = policy_engine.check_application_permission(app_name)
    if not allowed or not executable:
        raise PermissionError(f"Application '{app_name}' is not permitted: {msg}")

    # Launch subprocess cleanly
    try:
        proc = subprocess.Popen(executable, shell=True)
    except Exception as e:
        raise RuntimeError(f"Failed to launch application '{executable}': {e}")

    # Verify that the process actually exists and runs
    time.sleep(1.0)
    base_exe = executable.split(".")[0].lower()
    found = False
    pid = None

    for p in psutil.process_iter(['pid', 'name']):
        try:
            p_name = p.info['name'].lower()
            if base_exe in p_name:
                found = True
                pid = p.info['pid']
                break
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue

    if not found:
        # Give another short grace period
        time.sleep(1.5)
        for p in psutil.process_iter(['pid', 'name']):
            try:
                if base_exe in p.info['name'].lower():
                    found = True
                    pid = p.info['pid']
                    break
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                continue

    if not found:
        raise RuntimeError(f"Application '{app_name}' was launched, but no corresponding running process was observed.")

    return {
        "status": "launched",
        "app_name": app_name,
        "executable": executable,
        "pid": pid,
        "verified": True,
        "message": f"Successfully launched {app_name} (PID: {pid}). Process verified."
    }

@tool_registry.register(
    name="close_application",
    description="Closes an approved running application by process name.",
    parameters={
        "process_name": ToolParameter(
            name="process_name",
            type="string",
            description="Process name to terminate (e.g. 'notepad.exe', 'calc.exe')"
        )
    },
    permission_level=PermissionLevel.LEVEL_2_CONFIRMATION,
    expected_result_description="Process is safely terminated.",
    verification_method="Verify that the process is no longer active in psutil."
)
def close_application(process_name: str, **kwargs) -> Dict[str, Any]:
    target = process_name.lower()
    terminated_count = 0
    for p in psutil.process_iter(['pid', 'name']):
        try:
            if target in p.info['name'].lower():
                p.terminate()
                terminated_count += 1
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue

    time.sleep(1.0)
    # Verify
    remaining = [p.info['pid'] for p in psutil.process_iter(['pid', 'name']) if target in p.info['name'].lower()]
    if remaining:
        raise RuntimeError(f"Failed to fully terminate {process_name}; remaining PIDs: {remaining}")

    return {
        "status": "closed",
        "process_name": process_name,
        "terminated_instances": terminated_count,
        "verified": True,
        "message": f"Terminated {terminated_count} instance(s) of {process_name}. Verification passed."
    }

@tool_registry.register(
    name="list_running_applications",
    description="Lists currently running applications and processes with their PID and memory consumption.",
    parameters={},
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="List of top active processes.",
    verification_method="Inspect current process snapshot via psutil."
)
def list_running_applications(**kwargs) -> List[Dict[str, Any]]:
    apps = []
    for p in psutil.process_iter(['pid', 'name', 'memory_info']):
        try:
            mem_mb = round(p.info['memory_info'].rss / (1024 * 1024), 1)
            apps.append({
                "pid": p.info['pid'],
                "name": p.info['name'],
                "memory_mb": mem_mb
            })
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue

    apps.sort(key=lambda x: x["memory_mb"], reverse=True)
    return apps[:25]
