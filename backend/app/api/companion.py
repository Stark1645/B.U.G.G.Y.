import json
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from backend.app.intelligence.companion import companion_engine
from backend.app.intelligence.intent_engine import intent_engine
from backend.app.memory.memory_manager import memory_manager
from backend.app.schemas.agent import CompanionStreamRequest

router = APIRouter(prefix="/companion", tags=["Companion"])


@router.get("/greeting")
async def get_greeting():
    return await companion_engine.generate_greeting()


@router.get("/checkin")
async def get_checkin():
    return await companion_engine.generate_checkin()


@router.get("/history")
async def get_conversation_history(limit: int = 30):
    messages = await memory_manager.get_recent_conversation(limit=limit)
    return {"messages": messages}


@router.get("/profile")
async def get_user_profile():
    profile = await memory_manager.get_user_profile_summary()
    return {"profile": profile}


@router.post("/stream")
async def stream_companion_reply(req: CompanionStreamRequest):
    lang = intent_engine.detect_language(req.message)

    async def event_generator():
        async for event in companion_engine.stream_companion_reply(
            user_text=req.message.strip(),
            language=lang,
            source=req.source,
        ):
            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
