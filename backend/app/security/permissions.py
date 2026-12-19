from typing import Set
from backend.app.schemas.task import PermissionLevel

# Standard Allowlisted Applications that BUGGY can safely launch
ALLOWLISTED_APPLICATIONS = {
    "notepad": "notepad.exe",
    "notepad.exe": "notepad.exe",
    "calc": "calc.exe",
    "calculator": "calc.exe",
    "explorer": "explorer.exe",
    "file explorer": "explorer.exe",
    "code": "code.cmd",
    "vscode": "code.cmd",
    "vs code": "code.cmd",
    "visual studio code": "code.cmd",
    "antigravity": "antigravity.exe",
    "chrome": "chrome.exe",
    "google chrome": "chrome.exe",
    "browser": "chrome.exe",
    "edge": "msedge.exe",
    "msedge": "msedge.exe",
    "microsoft edge": "msedge.exe",
    "terminal": "wt.exe",
    "wt": "wt.exe",
    "powershell": "powershell.exe",
    "cmd": "cmd.exe",
    "whatsapp": "whatsapp:",
    "whatsapp.exe": "whatsapp:",
    "spotify": "spotify:",
    "discord": "discord:",
    "telegram": "tg:",
    "paint": "mspaint.exe",
    "mspaint": "mspaint.exe",
    "task manager": "taskmgr.exe",
    "taskmgr": "taskmgr.exe",
    "settings": "ms-settings:",
    "word": "winword.exe",
    "excel": "excel.exe",
    "powerpoint": "powerpnt.exe",
}

# Process-name substrings used to verify launched apps via psutil
PROCESS_MATCH_HINTS = {
    "whatsapp:": ("whatsapp",),
    "ms-settings:": ("systemsettings",),
    "spotify:": ("spotify",),
    "discord:": ("discord",),
    "tg:": ("telegram",),
    "code.cmd": ("code",),
    "wt.exe": ("windowsterminal", "wt"),
    "calc.exe": ("calculatorapp", "calc"),
    "explorer.exe": ("explorer",),
    "chrome.exe": ("chrome",),
    "msedge.exe": ("msedge",),
    "notepad.exe": ("notepad",),
    "mspaint.exe": ("mspaint", "paint"),
    "taskmgr.exe": ("taskmgr",),
    "winword.exe": ("winword",),
    "excel.exe": ("excel",),
    "powerpnt.exe": ("powerpnt",),
    "powershell.exe": ("powershell", "pwsh"),
    "cmd.exe": ("cmd",),
    "antigravity.exe": ("antigravity",),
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
