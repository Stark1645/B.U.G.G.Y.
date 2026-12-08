import logging
from typing import Dict, Any
from backend.app.voice.text_to_speech import tts_engine

logger = logging.getLogger("buggy.audio_manager")

class AudioManager:
    def __init__(self):
        self.is_listening = False
        self.is_speaking = False
        self.muted = False

    def set_listening(self, state: bool) -> None:
        self.is_listening = state

    def set_speaking(self, state: bool) -> None:
        self.is_speaking = state

    def speak_agent_reply(self, message: str) -> None:
        if self.muted:
            return
        self.set_speaking(True)
        try:
            tts_engine.speak(message, block=False)
        finally:
            self.set_speaking(False)

    def stop_speaking(self) -> None:
        self.set_speaking(False)

    def get_status(self) -> Dict[str, Any]:
        return {
            "is_listening": self.is_listening,
            "is_speaking": self.is_speaking,
            "muted": self.muted
        }

audio_manager = AudioManager()
