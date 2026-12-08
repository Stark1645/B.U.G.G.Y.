from enum import Enum
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field
from datetime import datetime
from backend.app.schemas.task import PermissionLevel

class ApprovalStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    EXPIRED = "EXPIRED"

class ApprovalRequest(BaseModel):
    approval_id: str
    task_id: str
    step_id: int
    tool_name: str
    tool_args: Dict[str, Any]
    permission_level: PermissionLevel
    description: str
    impact_summary: str
    reversibility: str
    status: ApprovalStatus = ApprovalStatus.PENDING
    created_at: datetime = Field(default_factory=datetime.utcnow)
    resolved_at: Optional[datetime] = None

class ApprovalDecision(BaseModel):
    approval_id: str
    approved: bool
    feedback: Optional[str] = None
