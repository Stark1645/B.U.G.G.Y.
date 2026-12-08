import os
import io
import asyncio
import logging
from typing import Dict, Any, List, Optional
import httpx
from backend.app.config import settings
from backend.app.memory.memory_manager import memory_manager

logger = logging.getLogger("buggy.tts")

# Verified AI Voice Catalog
VOICE_CATALOG = [
    {
        "id": "en-US-ChristopherNeural",
        "name": "Christopher (JARVIS Style)",
        "provider": "Edge Neural",
        "gender": "Male",
        "locale": "en-US",
        "accent": "American",
        "type": "Neural Cloud (Free)",
        "description": "Deep, confident, and poised tone inspired by JARVIS. Excellent for autonomous assistance.",
        "sample_text": "At your service, boss. All systems are fully operational."
    },
    {
        "id": "en-GB-RyanNeural",
        "name": "Ryan (British Sophisticated)",
        "provider": "Edge Neural",
        "gender": "Male",
        "locale": "en-GB",
        "accent": "British",
        "type": "Neural Cloud (Free)",
        "description": "Crisp, refined British accent with formal, high-intelligence inflection.",
        "sample_text": "Good day, boss. Diagnostics completed and standing by for orders."
    },
    {
        "id": "en-US-GuyNeural",
        "name": "Guy (Modern & Loyal)",
        "provider": "Edge Neural",
        "gender": "Male",
        "locale": "en-US",
        "accent": "American",
        "type": "Neural Cloud (Free)",
        "description": "Natural, energetic, and loyal persona. Very clear conversational pacing.",
        "sample_text": "Right away, boss! Analyzing task parameters now."
    },
    {
        "id": "en-US-JennyNeural",
        "name": "Jenny (FRIDAY Style)",
        "provider": "Edge Neural",
        "gender": "Female",
        "locale": "en-US",
        "accent": "American",
        "type": "Neural Cloud (Free)",
        "description": "Sharp, articulate, and calm female voice inspired by FRIDAY.",
        "sample_text": "System ready, boss. I have verified the workspace and prepared the pipeline."
    },
    {
        "id": "en-GB-SoniaNeural",
        "name": "Sonia (British Articulate)",
        "provider": "Edge Neural",
        "gender": "Female",
        "locale": "en-GB",
        "accent": "British",
        "type": "Neural Cloud (Free)",
        "description": "Formal British cadence with clear, executive pronunciation.",
        "sample_text": "Everything is running smoothly, boss. Awaiting your instruction."
    },
    {
        "id": "ta-IN-ValluvarNeural",
        "name": "Valluvar (Tamil Articulate)",
        "provider": "Edge Neural",
        "gender": "Male",
        "locale": "ta-IN",
        "accent": "Indian (Tamil)",
        "type": "Neural Cloud (Free)",
        "description": "Natural Tamil neural voice for native Tamil and Thanglish commands.",
        "sample_text": "வணக்கம் boss, உங்கள் கட்டளைக்கு BUGGY காத்திருக்கிறது."
    },
    {
        "id": "ta-IN-PallaviNeural",
        "name": "Pallavi (Tamil Natural)",
        "provider": "Edge Neural",
        "gender": "Female",
        "locale": "ta-IN",
        "accent": "Indian (Tamil)",
        "type": "Neural Cloud (Free)",
        "description": "Gentle, warm Tamil female voice for bilingual notifications.",
        "sample_text": "வணக்கம் boss, எல்லா பணிகளும் வெற்றிகரமாக முடிந்தது."
    },
    {
        "id": "elevenlabs:pNInz6obpgDQGcFmaJgB",
        "name": "Adam (ElevenLabs Deep)",
        "provider": "ElevenLabs",
        "gender": "Male",
        "locale": "en-US",
        "accent": "American",
        "type": "ElevenLabs API",
        "description": "Renowned deep narration voice. Requires ElevenLabs API key in .env (ELEVENLABS_API_KEY).",
        "sample_text": "Ready when you are, boss."
    },
    {
        "id": "elevenlabs:21m00Tcm4TlvDq8ikWAM",
        "name": "Rachel (ElevenLabs Calm)",
        "provider": "ElevenLabs",
        "gender": "Female",
        "locale": "en-US",
        "accent": "American",
        "type": "ElevenLabs API",
        "description": "Calm, conversational, and professional tone from ElevenLabs.",
        "sample_text": "Online and standing by, boss."
    },
    {
        "id": "sapi5:Microsoft Zira Desktop",
        "name": "Microsoft Zira (Windows Offline)",
        "provider": "Windows SAPI5",
        "gender": "Female",
        "locale": "en-US",
        "accent": "American",
        "type": "Local Offline",
        "description": "Windows built-in offline speech synthesizer fallback.",
        "sample_text": "BUGGY local speech synthesizer online."
    }
]

class NaturalTTSManager:
    def __init__(self):
        self.default_voice_id = "en-US-ChristopherNeural"
        self._cached_current_voice: Optional[str] = None

    async def get_current_voice_id(self) -> str:
        if self._cached_current_voice:
            return self._cached_current_voice
        try:
            val = await memory_manager.get_memory("preference", "selected_voice_id")
            if val:
                self._cached_current_voice = val
                return val
        except Exception:
            pass
        return self.default_voice_id

    async def set_current_voice_id(self, voice_id: str) -> bool:
        self._cached_current_voice = voice_id
        await memory_manager.set_memory("preference", "selected_voice_id", voice_id)
        return True

    def get_catalog(self) -> List[Dict[str, Any]]:
        return VOICE_CATALOG

    async def synthesize(self, text: str, voice_id: Optional[str] = None, rate: float = 1.0, pitch: float = 1.0) -> bytes:
        target_voice = voice_id or await self.get_current_voice_id()

        # Handle Edge Neural voices
        if not target_voice.startswith("sapi5:") and not target_voice.startswith("elevenlabs:"):
            try:
                import edge_tts
                rate_str = f"{int((rate - 1.0) * 100):+d}%"
                pitch_str = f"{int((pitch - 1.0) * 100):+d}Hz"
                communicate = edge_tts.Communicate(text, target_voice, rate=rate_str, pitch=pitch_str)
                buffer = io.BytesIO()
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        buffer.write(chunk["data"])
                audio_bytes = buffer.getvalue()
                if audio_bytes:
                    return audio_bytes
            except Exception as e:
                logger.error(f"Edge TTS synthesis error for {target_voice}: {e}")

        # Handle ElevenLabs if API key provided
        if target_voice.startswith("elevenlabs:"):
            api_key = os.getenv("ELEVENLABS_API_KEY", "")
            if api_key:
                voice_uuid = target_voice.replace("elevenlabs:", "")
                url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_uuid}"
                headers = {"xi-api-key": api_key, "Content-Type": "application/json"}
                data = {
                    "text": text,
                    "model_id": "eleven_monolingual_v1",
                    "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}
                }
                async with httpx.AsyncClient(timeout=15.0) as client:
                    res = await client.post(url, headers=headers, json=data)
                    if res.status_code == 200:
                        return res.content

        # Fallback to Edge Christopher if others fail
        try:
            import edge_tts
            communicate = edge_tts.Communicate(text, "en-US-ChristopherNeural")
            buffer = io.BytesIO()
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    buffer.write(chunk["data"])
            return buffer.getvalue()
        except Exception:
            return b""

    def speak_offline_fallback(self, text: str) -> None:
        """Windows SAPI5 fallback"""
        try:
            import subprocess
            escaped = text.replace('"', '""').replace("'", "''")
            cmd = f"Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Speak('{escaped}')"
            subprocess.Popen(["powershell", "-NoProfile", "-Command", cmd])
        except Exception as e:
            logger.error(f"Offline SAPI5 speak error: {e}")

tts_manager = NaturalTTSManager()
