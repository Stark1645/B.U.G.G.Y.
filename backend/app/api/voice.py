import io
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from typing import Optional
from backend.app.voice.text_to_speech import tts_manager, VOICE_CATALOG
from backend.app.voice.wake_word import wake_word_detector
from backend.app.voice.audio_manager import audio_manager

router = APIRouter(prefix="/voice", tags=["Voice"])

class SynthesizeRequest(BaseModel):
    text: str
    voice_id: Optional[str] = None
    rate: Optional[float] = 1.0
    pitch: Optional[float] = 1.0

class VoiceSelectRequest(BaseModel):
    voice_id: str

class WakeWordCheckRequest(BaseModel):
    text: str

@router.get("/catalog")
async def get_voice_catalog():
    current_id = await tts_manager.get_current_voice_id()
    return {
        "catalog": VOICE_CATALOG,
        "current_voice_id": current_id
    }

@router.get("/current")
async def get_current_voice():
    current_id = await tts_manager.get_current_voice_id()
    matched = next((v for v in VOICE_CATALOG if v["id"] == current_id), None)
    return {
        "current_voice_id": current_id,
        "details": matched
    }

@router.post("/select")
async def select_voice(req: VoiceSelectRequest):
    valid = any(v["id"] == req.voice_id for v in VOICE_CATALOG)
    if not valid:
        raise HTTPException(status_code=400, detail=f"Voice ID '{req.voice_id}' not found in catalog.")
    await tts_manager.set_current_voice_id(req.voice_id)
    return {"status": "saved", "selected_voice_id": req.voice_id}

@router.post("/synthesize")
async def synthesize_speech(req: SynthesizeRequest):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    audio_bytes = await tts_manager.synthesize(
        text=req.text,
        voice_id=req.voice_id,
        rate=req.rate or 1.0,
        pitch=req.pitch or 1.0
    )
    if not audio_bytes:
        # Fallback to SAPI5 if online synthesis failed
        tts_manager.speak_offline_fallback(req.text)
        return Response(content=b"", media_type="audio/mpeg")

    return Response(content=audio_bytes, media_type="audio/mpeg")

@router.post("/preview")
async def preview_voice(req: SynthesizeRequest):
    text = req.text.strip() or "At your service, boss. Systems fully operational."
    audio_bytes = await tts_manager.synthesize(
        text=text,
        voice_id=req.voice_id,
        rate=req.rate or 1.0,
        pitch=req.pitch or 1.0
    )
    if not audio_bytes:
        raise HTTPException(status_code=500, detail="Voice synthesis failed.")
    return Response(content=audio_bytes, media_type="audio/mpeg")

@router.get("/output-mode")
async def get_output_mode():
    """Returns live Windows volume/mute state and whether BUGGY should speak or show subtitles."""
    return audio_manager.get_system_volume_status()


@router.post("/wake-check")
async def check_wake_word(req: WakeWordCheckRequest):
    detected, remaining = wake_word_detector.detect(req.text)
    return {
        "wake_word_detected": detected,
        "remaining_command": remaining
    }
