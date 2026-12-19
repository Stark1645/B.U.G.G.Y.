import re
import logging
from typing import Dict, Any, Optional
from backend.app.schemas.task import TaskPlan, TaskStep, PermissionLevel
from backend.app.security.permissions import ALLOWLISTED_APPLICATIONS
from backend.app.intelligence.llm_client import llm_client
from backend.app.intelligence.prompt_manager import get_planning_prompt
from backend.app.tools.registry import tool_registry

logger = logging.getLogger("buggy.planner")

class TaskPlanner:
    def __init__(self):
        self.tool_registry = tool_registry

    async def create_plan(self, goal: str, context: str = "") -> TaskPlan:
        clean_goal = goal.strip()
        lower = clean_goal.lower()

        # Deterministic fast-path templates for standard operations
        fast_plan = self._get_deterministic_plan(clean_goal, lower)
        if fast_plan:
            return fast_plan

        # Dynamic LLM Planning via Qwen3:4B
        try:
            tools_desc = self.tool_registry.get_tools_description_prompt()
            prompt = get_planning_prompt(goal, tools_desc, context)
            response_json = await llm_client.generate_structured(prompt)

            if response_json and "steps" in response_json and len(response_json["steps"]) > 0:
                steps = []
                for s in response_json["steps"]:
                    steps.append(TaskStep(
                        step_id=s.get("step_id", len(steps) + 1),
                        title=s.get("title", "Execute action"),
                        description=s.get("description", ""),
                        tool_name=s.get("tool_name"),
                        tool_args=s.get("tool_args", {}),
                        permission_level=PermissionLevel(s.get("permission_level", 1)),
                        verification_method=s.get("verification_method", "Verify output")
                    ))
                
                requires_approval = any(st.permission_level > PermissionLevel.LEVEL_1_AUTONOMOUS for st in steps)
                return TaskPlan(
                    goal=clean_goal,
                    summary=response_json.get("summary", f"Plan prepared for: {clean_goal}"),
                    estimated_steps=len(steps),
                    steps=steps,
                    requires_approval=requires_approval,
                    approval_reason=response_json.get("approval_reason")
                )
        except Exception as e:
            logger.warning(f"LLM dynamic planning encountered an issue: {e}.")

        # Honest failure plan — NEVER silently substitute get_system_info for an unrelated goal!
        return TaskPlan(
            goal=clean_goal,
            summary=(
                f"I couldn't build an execution plan for '{clean_goal}' — "
                "no LLM provider returned a valid tool plan and it didn't match a supported quick action."
            ),
            estimated_steps=0,
            steps=[],
            requires_approval=False
        )

    def _get_deterministic_plan(self, goal: str, lower: str) -> Optional[TaskPlan]:
        # Dynamic fast-path for simple allowlisted Windows app launches (longest alias first)
        if not re.search(r"\b(?:and|then)\b", lower) and any(
            re.search(rf"\b{v}\b", lower) for v in ("open", "launch", "start", "thira", "podu")
        ):
            for alias in sorted(ALLOWLISTED_APPLICATIONS.keys(), key=len, reverse=True):
                if re.search(rf"\b{re.escape(alias)}\b", lower):
                    display = alias.title() if alias.islower() else alias
                    return TaskPlan(
                        goal=goal,
                        summary=f"Opening {display} for you right away, boss.",
                        estimated_steps=1,
                        steps=[
                            TaskStep(
                                step_id=1,
                                title=f"Launch {display}",
                                description=f"Launch Windows application '{alias}'",
                                tool_name="open_application",
                                tool_args={"app_name": alias},
                                permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
                                verification_method="Verify running process using psutil within 5 seconds."
                            )
                        ],
                        requires_approval=False
                    )

        # Fast template: Find Java projects
        if "java" in lower and any(f in lower for f in ["find", "search", "project", "thedu", "enga"]):
            return TaskPlan(
                goal=goal,
                summary="Scanning configured project directories for Java workspaces, boss.",
                estimated_steps=1,
                steps=[
                    TaskStep(
                        step_id=1,
                        title="Locate Java Projects",
                        description="Search for Maven/Gradle markers and Java source trees",
                        tool_name="find_projects",
                        tool_args={"language": "java"},
                        permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
                        verification_method="Verify existence of project markers at detected locations."
                    )
                ],
                requires_approval=False
            )

        # Fast template: Clean/Organize Downloads folder
        if "download" in lower and any(c in lower for c in ["clean", "organise", "organize", "olungu"]):
            return TaskPlan(
                goal=goal,
                summary="Inspecting Downloads folder to prepare an organization proposal for your approval, boss.",
                estimated_steps=2,
                steps=[
                    TaskStep(
                        step_id=1,
                        title="Inspect & Generate Organization Proposal",
                        description="Scan Downloads and categorize loose files without moving them",
                        tool_name="preview_organize_folder",
                        tool_args={"folder_path": "downloads"},
                        permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
                        verification_method="Proposal generated without altering any file state."
                    ),
                    TaskStep(
                        step_id=2,
                        title="Execute Approved File Organization",
                        description="Relocate categorized files into subfolders upon boss's approval",
                        tool_name="execute_organize_folder",
                        tool_args={"folder_path": "downloads", "_user_confirmed": True},
                        permission_level=PermissionLevel.LEVEL_2_CONFIRMATION,
                        verification_method="Verify each moved file exists at destination and no longer at source."
                    )
                ],
                requires_approval=True,
                approval_reason="Moving existing user files in Downloads requires confirmation."
            )

        # Fast template: System status / diagnostics
        if any(s in lower for s in ["system info", "diagnostics", "status", "specs"]):
            return TaskPlan(
                goal=goal,
                summary="Collecting full hardware and system diagnostics, boss.",
                estimated_steps=1,
                steps=[
                    TaskStep(
                        step_id=1,
                        title="Gather System Information",
                        description="Read CPU, RAM, disk and process telemetry",
                        tool_name="get_system_info",
                        tool_args={},
                        permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
                        verification_method="Immediate inspection from psutil."
                    )
                ],
                requires_approval=False
            )

        return None

planner = TaskPlanner()
