from typing import Set
from backend.app.schemas.task import PermissionLevel

# Standard Allowlisted Applications that BUGGY can safely launch
ALLOWLISTED_APPLICATIONS = {
    "notepad": "notepad.exe",
    "notepad.exe": "notepad.exe",
    "calc": "calc.exe",
    "calculator": "calc.exe",
    "explorer": "explorer.exe",
    "code": "code.cmd",
    "vscode": "code.cmd",
    "antigravity": "antigravity.exe",
    "chrome": "chrome.exe",
    "msedge": "msedge.exe",
    "terminal": "wt.exe",
    "powershell": "powershell.exe",
    "cmd": "cmd.exe",
}

# Operations classified as Level 3 (Extreme safeguard, never auto-approved)
LEVEL_3_OPERATIONS: Set[str] = {
    "permanent_delete",
    "format_drive",
    "registry_write",
    "privilege_escalation",
    "financial_transaction",
    "share_private_data",
}

# Operations classified as Level 2 (Require user confirmation before proceeding)
LEVEL_2_OPERATIONS: Set[str] = {
    "move_file",
    "rename_file",
    "edit_file",
    "execute_organize_folder",
    "organize_files_execute",
    "install_software",
    "change_system_setting",
    "execute_development_build",
}
