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
            reason = (
                task.plan.summary
                if task.plan and task.plan.summary
                else "No execution plan available."
            )
            task_manager.set_task_state(
                task.task_id,
                TaskState.FAILED,
                reason,
                {"reply_speech": reason},
            )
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
                approval_msg = f"Step '{step.title}' requires boss's confirmation before executing."
                task_manager.set_task_state(
                    task.task_id,
                    TaskState.AWAITING_APPROVAL,
                    approval_msg,
                    {
                        "step_id": step.step_id,
                        "tool_name": step.tool_name,
                        "permission_level": step.permission_level.value,
                        "reply_speech": f"Boss, I need your confirmation before running {step.title}.",
                    }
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
                            task_manager.set_task_state(
                                task.task_id,
                                TaskState.FAILED,
                                error_msg,
                                {"reply_speech": f"Sorry boss, {step.title} could not be verified. {error_msg}"},
                            )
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
                        fail_msg = f"Tool execution failed: {error_msg}"
                        task_manager.set_task_state(
                            task.task_id,
                            TaskState.FAILED,
                            fail_msg,
                            {"reply_speech": f"Sorry boss, {step.title} failed. {error_msg}"},
                        )
                        return

        # All steps successfully executed and verified!
        reply_speech = self._build_completion_speech(task)
        completion_summary = f"{reply_speech} ({task.plan.summary})" if task.plan.summary else reply_speech
        task_manager.set_task_state(
            task.task_id,
            TaskState.COMPLETED,
            reply_speech,
            {"total_steps": len(task.plan.steps), "reply_speech": reply_speech, "summary": task.plan.summary}
        )
        task.completion_report = completion_summary

    def _build_completion_speech(self, task: TaskRecord) -> str:
        if task.plan and len(task.plan.steps) == 1:
            step = task.plan.steps[0]
            if step.tool_name == "open_application":
                app_label = str(step.tool_args.get("app_name", "the app")).strip()
                display = app_label.title() if app_label.islower() else app_label
                return f"{display} is open and ready, boss."
            if step.tool_name == "get_system_info" and isinstance(step.result, dict):
                cpu = step.result.get("cpu_percent", "?")
                ram_pct = step.result.get("ram", {}).get("percent", "?") if isinstance(step.result.get("ram"), dict) else "?"
                return f"System check complete, boss. CPU is at {cpu} percent and RAM is at {ram_pct} percent."
            if step.tool_name in ("find_files", "find_projects") and isinstance(step.result, dict):
                count = step.result.get("count", 0)
                return f"Found {count} matching results for you, boss."
        if task.plan and task.plan.summary:
            return f"All done, boss. {task.plan.summary}"
        return "All done and verified, boss."

executor = TaskExecutor()
