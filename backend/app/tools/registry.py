import time
import inspect
import asyncio
import logging
from typing import Dict, Any, Callable, Optional, List
from backend.app.tools.schemas import ToolDefinition, ToolResult, ToolParameter
from backend.app.schemas.task import PermissionLevel
from backend.app.security.policy_engine import policy_engine

logger = logging.getLogger("buggy.tools")

class ToolRegistry:
    def __init__(self):
        self._tools: Dict[str, ToolDefinition] = {}
        self._executors: Dict[str, Callable] = {}

    def register(
        self,
        name: str,
        description: str,
        parameters: Dict[str, ToolParameter],
        expected_result_description: str,
        verification_method: str,
        permission_level: PermissionLevel = PermissionLevel.LEVEL_1_AUTONOMOUS,
        timeout_seconds: float = 30.0,
    ):
        def decorator(func: Callable):
            tool_def = ToolDefinition(
                name=name,
                description=description,
                parameters=parameters,
                permission_level=permission_level,
                timeout_seconds=timeout_seconds,
                expected_result_description=expected_result_description,
                verification_method=verification_method,
            )
            self._tools[name] = tool_def
            self._executors[name] = func
            logger.info(f"Registered tool: {name}")
            return func
        return decorator

    def get_tool(self, name: str) -> Optional[ToolDefinition]:
        return self._tools.get(name)

    def list_tools(self) -> List[ToolDefinition]:
        return list(self._tools.values())

    def get_tools_description_prompt(self) -> str:
        lines = []
        for name, tool in self._tools.items():
            params_desc = ", ".join([f"{p_name}: {p.type} ({'required' if p.required else 'optional'}) - {p.description}" for p_name, p in tool.parameters.items()])
            lines.append(f"- Tool: `{name}` | Permission: Level {tool.permission_level.value}")
            lines.append(f"  Description: {tool.description}")
            lines.append(f"  Parameters: {{{params_desc}}}")
            lines.append(f"  Verification: {tool.verification_method}\n")
        return "\n".join(lines)

    async def execute_tool(self, name: str, args: Dict[str, Any]) -> ToolResult:
        if name not in self._tools or name not in self._executors:
            return ToolResult(
                tool_name=name,
                success=False,
                error=f"Tool '{name}' is not registered in the Tool Registry."
            )

        tool_def = self._tools[name]
        executor = self._executors[name]

        # Verify permissions dynamically with policy engine
        perm_level, reason = policy_engine.evaluate_tool_permission(name, args)
        if perm_level > PermissionLevel.LEVEL_1_AUTONOMOUS and not args.get("_user_confirmed", False):
            return ToolResult(
                tool_name=name,
                success=False,
                error=f"Permission check blocked execution: {reason} (Requires user approval)"
            )

        start_time = time.time()
        try:
            # Handle async vs sync executors
            if inspect.iscoroutinefunction(executor):
                output = await asyncio.wait_for(executor(**args), timeout=tool_def.timeout_seconds)
            else:
                output = await asyncio.wait_for(
                    asyncio.to_thread(executor, **args),
                    timeout=tool_def.timeout_seconds
                )
            
            elapsed = time.time() - start_time
            return ToolResult(
                tool_name=name,
                success=True,
                output=output,
                execution_time_seconds=round(elapsed, 3),
            )
        except asyncio.TimeoutError:
            elapsed = time.time() - start_time
            logger.error(f"Tool {name} timed out after {tool_def.timeout_seconds} seconds")
            return ToolResult(
                tool_name=name,
                success=False,
                error=f"Tool execution timed out after {tool_def.timeout_seconds} seconds",
                execution_time_seconds=round(elapsed, 3),
            )
        except Exception as e:
            elapsed = time.time() - start_time
            logger.error(f"Tool {name} failed: {e}")
            return ToolResult(
                tool_name=name,
                success=False,
                error=str(e),
                execution_time_seconds=round(elapsed, 3),
            )

tool_registry = ToolRegistry()
