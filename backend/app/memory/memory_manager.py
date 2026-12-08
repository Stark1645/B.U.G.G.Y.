from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from sqlalchemy import select, delete
from backend.app.memory.database import AsyncSessionLocal
from backend.app.memory.models import MemoryItem, TaskHistoryModel, ConversationMessage


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MemoryManager:
    async def set_memory(
        self,
        category: str,
        key: str,
        value: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> MemoryItem:
        async with AsyncSessionLocal() as session:
            stmt = select(MemoryItem).where(MemoryItem.category == category, MemoryItem.key == key)
            result = await session.execute(stmt)
            item = result.scalar_one_or_none()

            if item:
                item.value = value
                item.metadata_json = metadata or {}
                item.updated_at = _utc_now()
            else:
                item = MemoryItem(
                    category=category,
                    key=key,
                    value=value,
                    metadata_json=metadata or {},
                    created_at=_utc_now(),
                    updated_at=_utc_now(),
                )
                session.add(item)

            await session.commit()
            await session.refresh(item)
            return item

    async def get_memory(self, category: str, key: str) -> Optional[str]:
        async with AsyncSessionLocal() as session:
            stmt = select(MemoryItem).where(MemoryItem.category == category, MemoryItem.key == key)
            result = await session.execute(stmt)
            item = result.scalar_one_or_none()
            return item.value if item else None

    async def list_memories(self, category: Optional[str] = None) -> List[Dict[str, Any]]:
        async with AsyncSessionLocal() as session:
            stmt = select(MemoryItem).order_by(MemoryItem.updated_at.desc())
            if category:
                stmt = stmt.where(MemoryItem.category == category)
            result = await session.execute(stmt)
            items = result.scalars().all()
            return [
                {
                    "id": m.id,
                    "category": m.category,
                    "key": m.key,
                    "value": m.value,
                    "metadata": m.metadata_json,
                    "updated_at": m.updated_at.isoformat() if m.updated_at else None,
                }
                for m in items
            ]

    async def delete_memory(self, memory_id: int) -> bool:
        async with AsyncSessionLocal() as session:
            stmt = delete(MemoryItem).where(MemoryItem.id == memory_id)
            result = await session.execute(stmt)
            await session.commit()
            return result.rowcount > 0

    async def save_conversation_message(
        self,
        role: str,
        content: str,
        source: str = "text",
        mood: Optional[str] = None,
    ) -> None:
        if not content or not content.strip():
            return
        async with AsyncSessionLocal() as session:
            msg = ConversationMessage(
                role=role,
                content=content.strip(),
                source=source,
                mood=mood,
                created_at=_utc_now(),
            )
            session.add(msg)
            await session.commit()

    async def get_recent_conversation(self, limit: int = 12) -> List[Dict[str, Any]]:
        async with AsyncSessionLocal() as session:
            stmt = (
                select(ConversationMessage)
                .order_by(ConversationMessage.id.desc())
                .limit(limit)
            )
            result = await session.execute(stmt)
            rows = list(reversed(result.scalars().all()))
            return [
                {
                    "id": r.id,
                    "role": r.role,
                    "content": r.content,
                    "source": r.source,
                    "mood": r.mood,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ]

    async def get_user_profile_summary(self) -> Dict[str, Any]:
        memories = await self.list_memories()
        profile: Dict[str, Any] = {
            "name": None,
            "preferences": [],
            "mood_journal": [],
            "life_events": [],
            "facts": [],
            "workspaces": [],
            "raw_count": len(memories),
        }
        for m in memories:
            cat = (m["category"] or "").lower()
            key = (m["key"] or "").lower()
            if cat == "profile" and key in ("name", "preferred_name", "nickname"):
                profile["name"] = profile["name"] or m["value"]
            elif cat == "preference":
                profile["preferences"].append(m)
            elif cat == "mood_journal":
                profile["mood_journal"].append(m)
            elif cat in ("life_event", "relationship"):
                profile["life_events"].append(m)
            elif cat == "workspace":
                profile["workspaces"].append(m)
            else:
                profile["facts"].append(m)
        return profile

    async def save_task_record(
        self,
        task_id: str,
        goal: str,
        state: str,
        plan_json: Optional[dict] = None,
        report: Optional[str] = None,
    ) -> None:
        async with AsyncSessionLocal() as session:
            stmt = select(TaskHistoryModel).where(TaskHistoryModel.task_id == task_id)
            res = await session.execute(stmt)
            record = res.scalar_one_or_none()
            if record:
                record.state = state
                record.completion_report = report
                record.completed_at = _utc_now()
            else:
                record = TaskHistoryModel(
                    task_id=task_id,
                    goal=goal,
                    state=state,
                    plan_json=plan_json,
                    completion_report=report,
                    created_at=_utc_now(),
                )
                session.add(record)
            await session.commit()

    async def get_task_history(self, limit: int = 15) -> List[Dict[str, Any]]:
        async with AsyncSessionLocal() as session:
            stmt = select(TaskHistoryModel).order_by(TaskHistoryModel.created_at.desc()).limit(limit)
            res = await session.execute(stmt)
            records = res.scalars().all()
            return [
                {
                    "task_id": r.task_id,
                    "goal": r.goal,
                    "state": r.state,
                    "plan": r.plan_json,
                    "completion_report": r.completion_report,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                    "completed_at": r.completed_at.isoformat() if r.completed_at else None,
                }
                for r in records
            ]


memory_manager = MemoryManager()
