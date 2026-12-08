from fastapi import APIRouter, HTTPException
from backend.app.schemas.agent import UserGoalRequest, AgentResponse
from backend.app.agent.orchestrator import orchestrator
from backend.app.agent.task_manager import task_manager

router = APIRouter(prefix="/agent", tags=["Agent"])

@router.post("/goal", response_model=AgentResponse)
async def submit_goal(req: UserGoalRequest):
    if not req.goal.strip():
        raise HTTPException(status_code=400, detail="Goal cannot be empty.")
    response = await orchestrator.process_user_goal(req.goal, source=req.source)
    return response

@router.get("/active")
async def get_active_task():
    task = task_manager.get_active_task()
    return {"active_task": task}

@router.post("/emergency-stop")
async def emergency_stop():
    task_manager.emergency_stop()
    return {
        "status": "stopped",
        "message": "EMERGENCY STOP executed. All active agent processes halted, boss."
    }
