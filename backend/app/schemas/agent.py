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
    llm_provider: Optional[str] = None
    llm_model: Optional[str] = None
    is_offline_fallback: bool = False
    task: Optional[TaskRecord] = None


class CompanionReplyOutput(BaseModel):
    reply: str = Field(..., min_length=1)


class ExtractedFact(BaseModel):
    category: str
    key: str
    value: str


class MemoryExtractionOutput(BaseModel):
    facts: List[ExtractedFact] = Field(default_factory=list)


class CompanionStreamRequest(BaseModel):
    message: str = Field(..., min_length=1)
    source: str = "text"


class LLMProviderInfo(BaseModel):
    name: str
    configured: bool
    reachable: bool
    model_loaded: bool
    is_cloud: bool
    fast_model: str
    reasoning_model: str
    available_models: List[str] = Field(default_factory=list)


class LLMStatusResponse(BaseModel):
    requested_provider: str
    active_provider: str
    llm_mode: str  # "cloud" | "local" | "offline"
    llm_online: bool
    cloud_enabled: bool
    allow_fallback: bool
    default_max_tokens: int
    fast_model: str
    reasoning_model: str
    configured_providers: List[str] = Field(default_factory=list)
    providers: List[LLMProviderInfo] = Field(default_factory=list)


class SystemHealth(BaseModel):
    status: str
    ollama_online: bool
    ollama_model_loaded: bool
    model_name: str
    llm_provider: str = "ollama"
    llm_online: bool = False
    llm_mode: str = "offline"
    configured_providers: List[str] = Field(default_factory=list)
    fast_model: Optional[str] = None
    reasoning_model: Optional[str] = None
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
