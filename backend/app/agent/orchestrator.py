import uuid
import asyncio
import logging
from typing import Optional
from backend.app.schemas.task import TaskRecord, TaskState
from backend.app.schemas.agent import AgentResponse, IntentType
from backend.app.intelligence.intent_engine import intent_engine
from backend.app.intelligence.context_manager import context_manager
from backend.app.intelligence.companion import companion_engine
from backend.app.memory.memory_manager import memory_manager
from backend.app.agent.task_manager import task_manager
from backend.app.agent.planner import planner
from backend.app.agent.executor import executor

logger = logging.getLogger("buggy.orchestrator")


class AgentOrchestrator:
    async def process_user_goal(self, goal: str, source: str = "text") -> AgentResponse:
        logger.info(f"Received user input: '{goal}' (source: {source})")
        context_manager.add_message("user", goal)

        # 1. Intent Classification
        intent = await intent_engine.classify_intent(goal)

        # 2. Check for emergency stop or cancel command
        if intent.primary_action == "cancel":
            active_task = task_manager.get_active_task()
            if active_task:
                task_manager.cancel_task(active_task.task_id)
                msg = "Operation halted immediately on your command, boss. Standing by."
                context_manager.add_message("assistant", msg)
                await self._safe_save_chat("user", goal, source)
                await self._safe_save_chat("assistant", msg, source)
                return AgentResponse(
                    task_id=active_task.task_id,
                    state=TaskState.CANCELLED,
                    message=msg,
                    reply_speech="Task cancelled, boss.",
                    mode="task",
                    task=active_task,
                )
            else:
                msg = "No active tasks were running, boss. All systems are resting peacefully."
                await self._safe_save_chat("user", goal, source)
                await self._safe_save_chat("assistant", msg, source)
                return AgentResponse(
                    task_id="none",
                    state=TaskState.IDLE,
                    message=msg,
                    reply_speech="Nothing to cancel, boss.",
                    mode="companion",
                )

        # 2.5. Clarifying question (avoid running wrong or dummy tasks when ambiguous)
        if intent.requires_clarification and intent.clarification_prompt:
            reply_text = intent.clarification_prompt.strip()
            context_manager.add_message("assistant", reply_text)
            await self._safe_save_chat("user", goal, source)
            await self._safe_save_chat("assistant", reply_text, source)
            chat_id = f"clarify_{uuid.uuid4().hex[:8]}"
            return AgentResponse(
                task_id=chat_id,
                state=TaskState.COMPLETED,
                message=reply_text,
                reply_speech=reply_text,
                mode="companion",
                task=None,
            )

        # 3. Companion Chat / Thinking Assistant / Personal Memory mode
        if intent.primary_action == "companion_chat" or intent.intent_type in (
            IntentType.COMPANION_CHAT,
            IntentType.MEMORY_SHARE,
        ):
            learned = await self._safe_extract_memories(goal)
            reply_text, mood, llm_meta = await companion_engine.generate_companion_reply_with_meta(
                user_text=goal,
                language=intent.detected_language,
                learned_memories=learned,
            )
            context_manager.add_message("assistant", reply_text)
            await self._safe_save_chat("user", goal, source, mood=mood)
            await self._safe_save_chat("assistant", reply_text, source, mood=mood)

            chat_id = f"chat_{uuid.uuid4().hex[:8]}"
            task_manager.emit_event(
                chat_id,
                TaskState.COMPLETED,
                f"Companion reply: {reply_text}",
                details={"mode": "companion", "learned": learned, **llm_meta},
            )
            return AgentResponse(
                task_id=chat_id,
                state=TaskState.COMPLETED,
                message=reply_text,
                reply_speech=reply_text,
                mode="companion",
                learned_memories=learned,
                llm_provider=llm_meta.get("llm_provider"),
                llm_model=llm_meta.get("llm_model"),
                is_offline_fallback=bool(llm_meta.get("is_offline_fallback")),
                task=None,
            )

        # 4. Windows Autonomous Task Pipeline
        await self._safe_save_chat("user", goal, source)
        task = task_manager.create_task(goal)
        asyncio.create_task(self._run_task_pipeline(task))

        ack_message = f"Right away, boss. Analyzing and preparing actions for: '{goal}'"
        return AgentResponse(
            task_id=task.task_id,
            state=TaskState.UNDERSTANDING,
            message=ack_message,
            reply_speech="On it, boss.",
            mode="task",
            task=task,
        )

    async def _safe_extract_memories(self, text: str):
        try:
            return await companion_engine.extract_and_save_memories(text)
        except Exception as e:
            logger.debug(f"Memory extraction skipped (DB not initialized?): {e}")
            return []

    async def _safe_save_chat(self, role: str, content: str, source: str = "text", mood: Optional[str] = None) -> None:
        try:
            await memory_manager.save_conversation_message(role, content, source=source, mood=mood)
        except Exception as e:
            logger.debug(f"Conversation save skipped: {e}")

    async def _run_task_pipeline(self, task: TaskRecord) -> None:
        try:
            task_manager.set_task_state(task.task_id, TaskState.PLANNING, "Developing optimal execution sequence...")
            context_str = context_manager.get_formatted_context()
            plan = await planner.create_plan(task.original_goal, context_str)
            task_manager.set_plan(task.task_id, plan)

            if task_manager.is_cancelled(task.task_id):
                return

            # If no tool plan applies, actually THINK and reply via Gemini/companion instead of failing blindly
            if not plan.steps:
                smart_reply, mood, llm_meta = await companion_engine.generate_companion_reply_with_meta(
                    user_text=task.original_goal,
                    language=intent_engine.detect_language(task.original_goal),
                )
                context_manager.add_message("assistant", smart_reply)
                await self._safe_save_chat("assistant", smart_reply, source="task", mood=mood)
                task_manager.set_task_state(
                    task.task_id,
                    TaskState.COMPLETED,
                    smart_reply,
                    {"reply_speech": smart_reply, "mode": "assistant_reply", **llm_meta},
                )
                task.completion_report = smart_reply
                return

            if plan.requires_approval:
                reason = plan.approval_reason or "User confirmation required for file modifications"
                task_manager.set_task_state(
                    task.task_id,
                    TaskState.AWAITING_APPROVAL,
                    f"Plan requires boss's confirmation: {reason}",
                    {"reply_speech": f"Boss, I need your confirmation before proceeding. {reason}"},
                )
                return

            await executor.execute_task(task)

            if task.state == TaskState.COMPLETED:
                report = task.completion_report or f"Completed: {task.original_goal}"
                context_manager.add_message("assistant", report)
                await self._safe_save_chat("assistant", report, source="task")
                try:
                    await memory_manager.save_task_record(
                        task_id=task.task_id,
                        goal=task.original_goal,
                        state=task.state.value,
                        plan_json=task.plan.model_dump() if task.plan else None,
                        report=report,
                    )
                except Exception as e:
                    logger.debug(f"Task history persistence skipped: {e}")
        except Exception as e:
            logger.error(f"Pipeline error for task {task.task_id}: {e}", exc_info=True)
            err_msg = f"Encountered unexpected operational issue: {str(e)}"
            task_manager.set_task_state(
                task.task_id,
                TaskState.FAILED,
                err_msg,
                {"reply_speech": f"Sorry boss, something went wrong. {str(e)}"},
            )

    async def handle_approval(self, task_id: str, approved: bool, feedback: Optional[str] = None) -> TaskRecord:
        task = task_manager.get_task(task_id)
        if not task:
            raise ValueError(f"Task '{task_id}' not found.")

        if not approved:
            task_manager.set_task_state(task_id, TaskState.CANCELLED, f"Step approval declined by boss. {feedback or ''}")
            return task

        task_manager.set_task_state(task_id, TaskState.EXECUTING, "Approval granted. Resuming execution...")
        if task.plan and task.plan.steps:
            for step in task.plan.steps:
                step.tool_args["_user_confirmed"] = True

        asyncio.create_task(executor.execute_task(task))
        return task


orchestrator = AgentOrchestrator()
