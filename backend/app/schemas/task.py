from enum import Enum
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from datetime import datetime

class TaskState(str, Enum):
    IDLE = "IDLE"
    UNDERSTANDING = "UNDERSTANDING"
    PLANNING = "PLANNING"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    EXECUTING = "EXECUTING"
    VERIFYING = "VERIFYING"
    RECOVERING = "RECOVERING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"

class PermissionLevel(int, Enum):
    LEVEL_1_AUTONOMOUS = 1
    LEVEL_2_CONFIRMATION = 2
    LEVEL_3_SAFEGUARD = 3

class TaskStep(BaseModel):
    step_id: int
    title: str
    description: str
    tool_name: Optional[str] = None
    tool_args: Dict[str, Any] = Field(default_factory=dict)
    permission_level: PermissionLevel = PermissionLevel.LEVEL_1_AUTONOMOUS
    status: str = "pending"  # pending, executing, verified, failed, skipped
    result: Optional[Any] = None
    verification_method: Optional[str] = None
    verified: bool = False
    verification_notes: Optional[str] = None
    error: Optional[str] = None

class TaskPlan(BaseModel):
    goal: str
    summary: str
    estimated_steps: int
    steps: List[TaskStep] = Field(default_factory=list)
    requires_approval: bool = False
    approval_reason: Optional[str] = None

class TaskExecutionEvent(BaseModel):
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    task_id: str
    state: TaskState
    message: str
    current_step: Optional[int] = None
    details: Dict[str, Any] = Field(default_factory=dict)

class TaskRecord(BaseModel):
    task_id: str
    original_goal: str
    state: TaskState = TaskState.IDLE
    plan: Optional[TaskPlan] = None
    current_step_index: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = None
    events: List[TaskExecutionEvent] = Field(default_factory=list)
    completion_report: Optional[str] = None
    error: Optional[str] = None
