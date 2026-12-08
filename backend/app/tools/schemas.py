from typing import Dict, Any, Optional, Callable
from pydantic import BaseModel, Field
from backend.app.schemas.task import PermissionLevel

class ToolParameter(BaseModel):
    name: str
    type: str
    description: str
    required: bool = True
    default: Optional[Any] = None

class ToolDefinition(BaseModel):
    name: str
    description: str
    parameters: Dict[str, ToolParameter]
    permission_level: PermissionLevel = PermissionLevel.LEVEL_1_AUTONOMOUS
    timeout_seconds: float = 30.0
    expected_result_description: str
    verification_method: str  # Description or identifier of how to verify

class ToolResult(BaseModel):
    tool_name: str
    success: bool
    output: Any = None
    error: Optional[str] = None
    execution_time_seconds: float = 0.0
    verification_details: Optional[Dict[str, Any]] = None
