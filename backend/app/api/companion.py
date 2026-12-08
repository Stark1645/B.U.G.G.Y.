from fastapi import APIRouter
from backend.app.intelligence.companion import companion_engine
from backend.app.memory.memory_manager import memory_manager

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
