import re
from pathlib import Path
from typing import Tuple

class SecurityValidator:
    DANGEROUS_PATTERNS = [
        r";\s*rm\b",
        r";\s*del\b",
        r"format\s+[c-z]:",
        r"powershell.*-enc",
        r"cmd\.exe\s+/c.*del",
        r"Invoke-Expression",
        r"\biex\b",
    ]

    @classmethod
    def is_safe_command_string(cls, command: str) -> Tuple[bool, str]:
        for pattern in cls.DANGEROUS_PATTERNS:
            if re.search(pattern, command, re.IGNORECASE):
                return False, f"Prohibited pattern detected matching: {pattern}"
        return True, "Safe"

    @classmethod
    def sanitize_path(cls, path_str: str) -> Path:
        resolved = Path(path_str).resolve()
        return resolved
