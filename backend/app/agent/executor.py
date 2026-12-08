import asyncio
import logging
from typing import Dict, Any, Optional
from backend.app.schemas.task import TaskRecord, TaskState, PermissionLevel
from backend.app.agent.task_manager import task_manager
from backend.app.tools.registry import tool_registry
from backend.app.agent.verifier import verifier
from backend.app.agent.recovery import recovery_engine
from backend.app.agent.observer import observer

logger = logging.getLogger("buggy.executor")

class TaskExecutor:
    async def execute_task(self, task: TaskRecord) -> None:
        if not task.plan or not task.plan.steps:
            task_manager.set_task_state(task.task_id, TaskState.FAILED, "No execution plan available.")
            return

        task_manager.set_task_state(task.task_id, TaskState.EXECUTING, f"Executing plan: {task.plan.summary}")

        for index, step in enumerate(task.plan.steps):
            # Check for cancellation before each step
            if task_manager.is_cancelled(task.task_id):
                logger.info(f"Task {task.task_id} cancellation detected. Halting execution.")
                return

            task.current_step_index = index

            # Check if this step requires user approval
            if step.permission_level > PermissionLevel.LEVEL_1_AUTONOMOUS and not step.tool_args.get("_user_confirmed", False):
                task_manager.set_task_state(
                    task.task_id,
                    TaskState.AWAITING_APPROVAL,
                    f"Step '{step.title}' requires boss's confirmation before executing.",
                    {"step_id": step.step_id, "tool_name": step.tool_name, "permission_level": step.permission_level.value}
                )
                return  # Pause execution until approved via approval API

            # Step execution loop with bounded retries
            step.status = "executing"
            task_manager.emit_event(task.task_id, TaskState.EXECUTING, f"Starting step: {step.title}", current_step=step.step_id)

            retry_count = 0
            step_success = False

            while retry_count <= 2 and not step_success:
                if task_manager.is_cancelled(task.task_id):
                    return

                # Capture pre-execution snapshot
                snap_before = observer.capture_snapshot()

                # Execute tool
                tool_res = await tool_registry.execute_tool(step.tool_name, step.tool_args)
                snap_after = observer.capture_snapshot()
                delta = observer.compute_delta(snap_before, snap_after)

                if tool_res.success:
                    # Verification phase
                    task_manager.set_task_state(task.task_id, TaskState.VERIFYING, f"Verifying outcome for: {step.title}")
                    v_ok, v_notes = verifier.verify_step_outcome(
                        step.tool_name,
                        step.tool_args,
                        tool_res.output,
                        step.verification_method or ""
                    )

                    if v_ok:
                        step.status = "verified"
                        step.result = tool_res.output
                        step.verified = True
                        step.verification_notes = v_notes
                        step_success = True
                        task_manager.emit_event(
                            task.task_id,
                            TaskState.EXECUTING,
                            f"Step verified: {step.title}. {v_notes}",
                            current_step=step.step_id,
                            details={"delta": delta}
                        )
                    else:
                        error_msg = f"Action finished but verification failed: {v_notes}"
                        step.error = error_msg
                        recovery = recovery_engine.get_recovery_action(step.tool_name, error_msg, retry_count)
                        if recovery:
                            task_manager.set_task_state(task.task_id, TaskState.RECOVERING, recovery["reason"])
                            await asyncio.sleep(recovery["backoff_seconds"])
                            retry_count += 1
                        else:
                            step.status = "failed"
                            task_manager.set_task_state(task.task_id, TaskState.FAILED, error_msg)
                            return
                else:
                    error_msg = tool_res.error or "Unknown tool execution failure."
                    step.error = error_msg
                    recovery = recovery_engine.get_recovery_action(step.tool_name, error_msg, retry_count)
                    if recovery:
                        task_manager.set_task_state(task.task_id, TaskState.RECOVERING, recovery["reason"])
                        await asyncio.sleep(recovery["backoff_seconds"])
                        retry_count += 1
                    else:
                        step.status = "failed"
                        task_manager.set_task_state(task.task_id, TaskState.FAILED, f"Tool execution failed: {error_msg}")
                        return

        # All steps successfully executed and verified!
        task_manager.set_task_state(
            task.task_id,
            TaskState.COMPLETED,
            f"All operations successfully verified and completed for boss.",
            {"total_steps": len(task.plan.steps)}
        )
        task.completion_report = f"Task completed successfully: {task.plan.summary}"

executor = TaskExecutor()
