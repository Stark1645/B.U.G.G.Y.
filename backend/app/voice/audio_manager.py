import logging
import sys
from typing import Dict, Any
from backend.app.config import settings
from backend.app.voice.text_to_speech import tts_manager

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
        status = self.get_system_volume_status()
        if status.get("output_mode") == "subtitle":
            return
        self.set_speaking(True)
        try:
            tts_manager.speak_offline_fallback(message)
        finally:
            self.set_speaking(False)

    def stop_speaking(self) -> None:
        self.set_speaking(False)

    def get_system_volume_status(self) -> Dict[str, Any]:
        """
        Reads the Windows master speaker volume & mute state via pycaw (Core Audio).
        Returns output_mode='subtitle' when muted or below SUBTITLE_VOLUME_THRESHOLD.
        Fails open to 'voice' if Core Audio is unavailable.
        """
        threshold = max(0, min(100, int(settings.SUBTITLE_VOLUME_THRESHOLD)))
        if self.muted:
            return {
                "supported": True,
                "volume_percent": 0,
                "is_muted": True,
                "threshold_percent": threshold,
                "output_mode": "subtitle",
            }

        if sys.platform != "win32":
            return {
                "supported": False,
                "volume_percent": None,
                "is_muted": None,
                "threshold_percent": threshold,
                "output_mode": "voice",
            }

        initialized = False
        try:
            import comtypes
            from ctypes import cast, POINTER
            from comtypes import CLSCTX_ALL
            from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume

            comtypes.CoInitialize()
            initialized = True

            speakers = AudioUtilities.GetSpeakers()
            # Support both newer pycaw (EndpointVolume property) and older Activate API
            if hasattr(speakers, "EndpointVolume") and speakers.EndpointVolume is not None:
                volume = speakers.EndpointVolume
            else:
                interface = speakers.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None)
                volume = cast(interface, POINTER(IAudioEndpointVolume))

            level_scalar = float(volume.GetMasterVolumeLevelScalar())
            volume_pct = max(0, min(100, round(level_scalar * 100)))
            is_muted = bool(volume.GetMute())
            use_subtitles = is_muted or volume_pct < threshold

            return {
                "supported": True,
                "volume_percent": volume_pct,
                "is_muted": is_muted,
                "threshold_percent": threshold,
                "output_mode": "subtitle" if use_subtitles else "voice",
            }
        except Exception as e:
            logger.debug(f"System volume check unavailable: {e}")
            return {
                "supported": False,
                "volume_percent": None,
                "is_muted": None,
                "threshold_percent": threshold,
                "output_mode": "voice",
            }
        finally:
            if initialized:
                try:
                    import comtypes
                    comtypes.CoUninitialize()
                except Exception:
                    pass

    def get_status(self) -> Dict[str, Any]:
        return {
            "is_listening": self.is_listening,
            "is_speaking": self.is_speaking,
            "muted": self.muted,
            "audio": self.get_system_volume_status(),
        }


audio_manager = AudioManager()
