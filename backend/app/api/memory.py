from fastapi import APIRouter, HTTPException
from typing import Optional, Dict, Any
from pydantic import BaseModel
from backend.app.memory.memory_manager import memory_manager

router = APIRouter(prefix="/memory", tags=["Memory"])

class MemoryCreateRequest(BaseModel):
    category: str
    key: str
    value: str
    metadata: Optional[Dict[str, Any]] = None

@router.get("")
async def list_memories(category: Optional[str] = None):
    memories = await memory_manager.list_memories(category=category)
    return {"memories": memories}

@router.post("")
async def create_or_update_memory(req: MemoryCreateRequest):
    item = await memory_manager.set_memory(req.category, req.key, req.value, req.metadata)
    return {
        "status": "saved",
        "id": item.id,
        "category": item.category,
        "key": item.key,
        "value": item.value
    }

@router.delete("/{memory_id}")
async def delete_memory(memory_id: int):
    success = await memory_manager.delete_memory(memory_id)
    if not success:
        raise HTTPException(status_code=404, detail="Memory item not found.")
    return {"status": "deleted", "id": memory_id}

@router.get("/history")
async def get_task_history(limit: int = 15):
    history = await memory_manager.get_task_history(limit=limit)
    return {"history": history}
