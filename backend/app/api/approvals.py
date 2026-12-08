from fastapi import APIRouter, HTTPException
from backend.app.schemas.approval import ApprovalDecision
from backend.app.agent.orchestrator import orchestrator
from backend.app.agent.task_manager import task_manager
from backend.app.schemas.task import TaskState

router = APIRouter(prefix="/approvals", tags=["Approvals"])

@router.get("/pending")
async def get_pending_approvals():
    pending = []
    for task in task_manager.list_tasks(limit=10):
        if task.state == TaskState.AWAITING_APPROVAL and task.plan:
            step = task.plan.steps[task.current_step_index] if task.current_step_index < len(task.plan.steps) else None
            pending.append({
                "task_id": task.task_id,
                "goal": task.original_goal,
                "summary": task.plan.summary,
                "step": step,
                "reason": task.plan.approval_reason
            })
    return {"pending_approvals": pending}

@router.post("/decision")
async def submit_approval_decision(decision: ApprovalDecision):
    task = task_manager.get_task(decision.approval_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{decision.approval_id}' not found.")

    res_task = await orchestrator.handle_approval(decision.approval_id, decision.approved, decision.feedback)
    return {
        "status": "resolved",
        "task_id": res_task.task_id,
        "approved": decision.approved,
        "current_state": res_task.state
    }
