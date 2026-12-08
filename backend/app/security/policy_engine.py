from pathlib import Path
from typing import List, Tuple, Optional
from backend.app.config import settings
from backend.app.schemas.task import PermissionLevel
from backend.app.security.permissions import ALLOWLISTED_APPLICATIONS, LEVEL_2_OPERATIONS, LEVEL_3_OPERATIONS
from backend.app.security.validation import SecurityValidator

class PolicyEngine:
    def __init__(self, permitted_dirs: Optional[List[Path]] = None):
        self.permitted_dirs = permitted_dirs or settings.permitted_dirs_list

    def add_permitted_dir(self, directory: Path) -> None:
        resolved = directory.resolve()
        if resolved not in self.permitted_dirs:
            self.permitted_dirs.append(resolved)

    def is_path_permitted(self, target_path: Path) -> bool:
        resolved = target_path.resolve()
        for p_dir in self.permitted_dirs:
            try:
                resolved.relative_to(p_dir)
                return True
            except ValueError:
                continue
        return False

    def check_application_permission(self, app_name: str) -> Tuple[bool, str, Optional[str]]:
        cleaned = app_name.strip().lower()
        if cleaned in ALLOWLISTED_APPLICATIONS:
            return True, "Application is in allowlist", ALLOWLISTED_APPLICATIONS[cleaned]
        for key, exe in ALLOWLISTED_APPLICATIONS.items():
            if key in cleaned:
                return True, f"Application matched allowlisted binary {exe}", exe
        return False, f"Application '{app_name}' is not in the approved allowlist.", None

    def evaluate_tool_permission(self, tool_name: str, tool_args: dict) -> Tuple[PermissionLevel, str]:
        if tool_name in LEVEL_3_OPERATIONS:
            return PermissionLevel.LEVEL_3_SAFEGUARD, f"Operation '{tool_name}' carries high safety impact and requires explicit approval."

        if tool_name in LEVEL_2_OPERATIONS:
            return PermissionLevel.LEVEL_2_CONFIRMATION, f"Operation '{tool_name}' modifies files or system state and requires confirmation."

        # Check registered tool permission level if registered
        from backend.app.tools.registry import tool_registry
        reg_tool = tool_registry.get_tool(tool_name)
        if reg_tool and reg_tool.permission_level > PermissionLevel.LEVEL_1_AUTONOMOUS:
            return reg_tool.permission_level, f"Tool '{tool_name}' requires permission Level {reg_tool.permission_level.value}."

        # Check path safety for file operations
        if "path" in tool_args:
            path_val = Path(tool_args["path"])
            if not self.is_path_permitted(path_val):
                return PermissionLevel.LEVEL_2_CONFIRMATION, f"Path '{path_val}' is outside default permitted directories. Confirmation required."

        return PermissionLevel.LEVEL_1_AUTONOMOUS, "Action is safe for autonomous execution."

policy_engine = PolicyEngine()
