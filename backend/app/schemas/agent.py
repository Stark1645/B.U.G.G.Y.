from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from backend.app.schemas.task import TaskRecord, TaskState


class IntentType(str):
    QUESTION = "QUESTION"
    COMMAND = "COMMAND"
    MULTI_STEP_GOAL = "MULTI_STEP_GOAL"
    FILE_OPERATION = "FILE_OPERATION"
    APPLICATION_OPERATION = "APPLICATION_OPERATION"
    SYSTEM_OPERATION = "SYSTEM_OPERATION"
    SCHEDULED_TASK = "SCHEDULED_TASK"
    CLARIFICATION = "CLARIFICATION"
    COMPANION_CHAT = "COMPANION_CHAT"
    MEMORY_SHARE = "MEMORY_SHARE"


class IntentClassification(BaseModel):
    intent_type: str
    primary_action: str
    targets: List[str] = Field(default_factory=list)
    parameters: Dict[str, Any] = Field(default_factory=dict)
    confidence: float = 1.0
    detected_language: str = "en"
    requires_clarification: bool = False
    clarification_prompt: Optional[str] = None


class UserGoalRequest(BaseModel):
    goal: str
    context: Dict[str, Any] = Field(default_factory=dict)
    source: str = "text"  # "text" or "voice"


class AgentResponse(BaseModel):
    task_id: str
    state: TaskState
    message: str
    reply_speech: Optional[str] = None
    mode: str = "task"  # "companion" or "task"
    learned_memories: List[str] = Field(default_factory=list)
    task: Optional[TaskRecord] = None


class SystemHealth(BaseModel):
    status: str
    ollama_online: bool
    ollama_model_loaded: bool
    model_name: str
    active_tasks_count: int
    memory_records_count: int
    cpu_percent: float
    ram_used_gb: float
    ram_total_gb: float
    ram_percent: float = 0.0
    disk_c_percent: float = 0.0
    disk_e_percent: float = 0.0
    battery_percent: Optional[int] = None
    battery_plugged: Optional[bool] = None
