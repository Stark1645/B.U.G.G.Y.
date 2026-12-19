import os
import shutil
import subprocess
import time
from pathlib import Path
import psutil
from typing import Dict, Any, List, Optional, Tuple
from backend.app.tools.registry import tool_registry
from backend.app.tools.schemas import ToolParameter
from backend.app.schemas.task import PermissionLevel
from backend.app.security.permissions import PROCESS_MATCH_HINTS
from backend.app.security.policy_engine import policy_engine


def _candidate_exe_paths(executable: str) -> List[Path]:
    exe_lower = executable.lower()
    local_app = os.environ.get("LOCALAPPDATA", "")
    prog_files = os.environ.get("PROGRAMFILES", r"C:\Program Files")
    prog_files_x86 = os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")
    paths: List[Path] = []

    if exe_lower == "chrome.exe":
        paths.extend([
            Path(prog_files) / "Google" / "Chrome" / "Application" / "chrome.exe",
            Path(prog_files_x86) / "Google" / "Chrome" / "Application" / "chrome.exe",
            Path(local_app) / "Google" / "Chrome" / "Application" / "chrome.exe",
        ])
    elif exe_lower == "msedge.exe":
        paths.extend([
            Path(prog_files_x86) / "Microsoft" / "Edge" / "Application" / "msedge.exe",
            Path(prog_files) / "Microsoft" / "Edge" / "Application" / "msedge.exe",
        ])
    elif exe_lower == "code.cmd":
        paths.extend([
            Path(local_app) / "Programs" / "Microsoft VS Code" / "Code.exe",
            Path(prog_files) / "Microsoft VS Code" / "Code.exe",
        ])
    return paths


def _process_hints_for(app_name: str, executable: str) -> Tuple[str, ...]:
    exe_lower = executable.lower()
    if exe_lower in PROCESS_MATCH_HINTS:
        return PROCESS_MATCH_HINTS[exe_lower]
    cleaned = executable.rstrip(":").split(".")[0].lower()
    return (cleaned, app_name.strip().lower().split(".")[0])


def _find_running_process(hints: Tuple[str, ...]) -> Optional[Tuple[int, str]]:
    for p in psutil.process_iter(['pid', 'name']):
        try:
            p_name = (p.info['name'] or "").lower()
            if any(h and h in p_name for h in hints):
                return p.info['pid'], p.info['name']
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    return None


@tool_registry.register(
    name="open_application",
    description="Opens an approved Windows application (Notepad, Calculator, Explorer, VS Code, Chrome, Edge, WhatsApp, Terminal, Spotify, Discord, etc.).",
    parameters={
        "app_name": ToolParameter(
            name="app_name",
            type="string",
            description="Name or alias of the application to launch (e.g., 'chrome', 'whatsapp', 'notepad', 'calc', 'explorer', 'vscode')"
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

    hints = _process_hints_for(app_name, executable)
    is_uri = executable.endswith(":")

    # Launch cleanly using Windows protocol handler, App Paths, or resolved executable
    try:
        if is_uri:
            os.startfile(executable)
        else:
            resolved = shutil.which(executable)
            if not resolved:
                for candidate in _candidate_exe_paths(executable):
                    if candidate.exists():
                        resolved = str(candidate)
                        break
            if resolved:
                subprocess.Popen([resolved])
            else:
                # Uses Windows ShellExecute / App Paths registry (works for chrome.exe, winword.exe, etc.)
                os.startfile(executable)
    except OSError as e:
        raise RuntimeError(f"Could not launch '{app_name}' ({executable}): {e}")
    except Exception as e:
        raise RuntimeError(f"Failed to launch application '{executable}': {e}")

    # Wait up to 4.0s for the launched process to appear (UWP/protocol apps take a moment)
    found_proc: Optional[Tuple[int, str]] = None
    for wait_s in (0.8, 1.0, 1.1, 1.1):
        time.sleep(wait_s)
        found_proc = _find_running_process(hints)
        if found_proc:
            break

    if not found_proc:
        raise RuntimeError(
            f"Launch was triggered for '{app_name}' ({executable}), but no running process matching {hints} was observed. "
            f"Please check that {app_name} is installed."
        )

    pid, proc_name = found_proc
    return {
        "status": "launched",
        "app_name": app_name,
        "executable": executable,
        "pid": pid,
        "verified_process": proc_name,
        "verified": True,
        "message": f"Successfully launched {app_name} ({proc_name}, PID: {pid}). Process verified."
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
