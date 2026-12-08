import logging
from typing import Dict, Any

logger = logging.getLogger("buggy.stt")

class SpeechToTextEngine:
    def __init__(self):
        self.enabled = True

    async def transcribe_audio_bytes(self, audio_data: bytes, format: str = "wav") -> Dict[str, Any]:
        """
        Transcribes speech audio received from frontend microphone.
        """
        logger.info(f"Received audio blob for transcription ({len(audio_data)} bytes, format: {format})")
        # In MVP, web client uses Web Speech API or passes transcribed text directly.
        # Fallback transcription response
        return {
            "text": "",
            "confidence": 0.0,
            "error": "Backend raw byte transcription fallback; Web Speech API provides client-side transcription."
        }

stt_engine = SpeechToTextEngine()
