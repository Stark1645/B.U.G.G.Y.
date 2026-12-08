import re
from typing import Tuple
from backend.app.config import settings

class WakeWordDetector:
    def __init__(self, wake_word: str = settings.WAKE_WORD):
        self.wake_word = wake_word.strip().lower()

    def detect(self, speech_text: str) -> Tuple[bool, str]:
        """
        Detects if wake word is present in the beginning of speech text.
        Returns (detected, remaining_command).
        """
        clean = speech_text.strip()
        lower = clean.lower()

        # Check exact or fuzzy wake word patterns
        patterns = [
            r"^hey\s+buggy[\s,!\.]*",
            r"^buggy[\s,!\.]*",
            r"^hi\s+buggy[\s,!\.]*",
            r"^hello\s+buggy[\s,!\.]*",
        ]

        for p in patterns:
            match = re.search(p, lower)
            if match:
                remaining = clean[match.end():].strip()
                return True, remaining

        return False, clean

wake_word_detector = WakeWordDetector()
