import uuid
import inspect
import asyncio
import logging
from typing import Dict, Any, Optional, List, Callable
from datetime import datetime, timezone
from backend.app.schemas.task import TaskRecord, TaskState, TaskPlan, TaskExecutionEvent

logger = logging.getLogger("buggy.task_manager")

class TaskManager:
    def __init__(self):
        self._tasks: Dict[str, TaskRecord] = {}
        self._active_task_id: Optional[str] = None
        self._event_subscribers: List[Callable[[TaskExecutionEvent], Any]] = []
        self._cancel_flags: Dict[str, bool] = {}

    def create_task(self, goal: str) -> TaskRecord:
        task_id = f"task_{uuid.uuid4().hex[:8]}"
        task = TaskRecord(
            task_id=task_id,
            original_goal=goal,
            state=TaskState.UNDERSTANDING,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc)
        )
        self._tasks[task_id] = task
        self._active_task_id = task_id
        self._cancel_flags[task_id] = False
        self.emit_event(task_id, TaskState.UNDERSTANDING, f"Initiated task for goal: '{goal}'")
        return task

    def get_task(self, task_id: str) -> Optional[TaskRecord]:
        return self._tasks.get(task_id)

    def get_active_task(self) -> Optional[TaskRecord]:
        if self._active_task_id:
            return self._tasks.get(self._active_task_id)
        return None

    def list_tasks(self, limit: int = 20) -> List[TaskRecord]:
        tasks = list(self._tasks.values())
        tasks.sort(key=lambda t: t.created_at, reverse=True)
        return tasks[:limit]

    def set_task_state(self, task_id: str, new_state: TaskState, message: str, details: Optional[Dict[str, Any]] = None) -> None:
        task = self._tasks.get(task_id)
        if not task:
            return

        task.state = new_state
        task.updated_at = datetime.now(timezone.utc)
        if new_state in [TaskState.COMPLETED, TaskState.FAILED, TaskState.CANCELLED]:
            task.completed_at = datetime.now(timezone.utc)
            if self._active_task_id == task_id:
                self._active_task_id = None

        self.emit_event(task_id, new_state, message, task.current_step_index, details or {})

    def set_plan(self, task_id: str, plan: TaskPlan) -> None:
        task = self._tasks.get(task_id)
        if task:
            task.plan = plan
            task.state = TaskState.AWAITING_APPROVAL if plan.requires_approval else TaskState.EXECUTING
            task.updated_at = datetime.now(timezone.utc)
            self.emit_event(
                task_id,
                task.state,
                f"Generated plan with {len(plan.steps)} steps: {plan.summary}"
            )

    def cancel_task(self, task_id: str) -> bool:
        if task_id in self._tasks:
            self._cancel_flags[task_id] = True
            self.set_task_state(task_id, TaskState.CANCELLED, "Task cancelled by boss.")
            return True
        return False

    def emergency_stop(self) -> None:
        logger.warning("EMERGENCY STOP TRIGGERED!")
        for tid in list(self._tasks.keys()):
            if self._tasks[tid].state not in [TaskState.COMPLETED, TaskState.FAILED, TaskState.CANCELLED]:
                self.cancel_task(tid)
        self._active_task_id = None

    def is_cancelled(self, task_id: str) -> bool:
        return self._cancel_flags.get(task_id, False)

    def subscribe_events(self, callback: Callable[[TaskExecutionEvent], Any]) -> None:
        self._event_subscribers.append(callback)

    def unsubscribe_events(self, callback: Callable[[TaskExecutionEvent], Any]) -> None:
        if callback in self._event_subscribers:
            self._event_subscribers.remove(callback)

    def emit_event(
        self,
        task_id: str,
        state: TaskState,
        message: str,
        current_step: Optional[int] = None,
        details: Optional[Dict[str, Any]] = None
    ) -> None:
        event = TaskExecutionEvent(
            timestamp=datetime.now(timezone.utc),
            task_id=task_id,
            state=state,
            message=message,
            current_step=current_step,
            details=details or {}
        )
        task = self._tasks.get(task_id)
        if task:
            task.events.append(event)

        for callback in self._event_subscribers:
            try:
                if inspect.iscoroutinefunction(callback):
                    asyncio.create_task(callback(event))
                else:
                    callback(event)
            except Exception as e:
                logger.error(f"Error in event subscriber: {e}")

task_manager = TaskManager()
