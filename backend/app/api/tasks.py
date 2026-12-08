from fastapi import APIRouter, HTTPException
from typing import List
from backend.app.schemas.task import TaskRecord
from backend.app.agent.task_manager import task_manager

router = APIRouter(prefix="/tasks", tags=["Tasks"])

@router.get("", response_model=List[TaskRecord])
async def list_tasks(limit: int = 20):
    return task_manager.list_tasks(limit=limit)

@router.get("/{task_id}", response_model=TaskRecord)
async def get_task(task_id: str):
    task = task_manager.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found.")
    return task

@router.post("/{task_id}/cancel")
async def cancel_task(task_id: str):
    success = task_manager.cancel_task(task_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found.")
    return {"status": "cancelled", "task_id": task_id, "message": "Task safely cancelled."}
