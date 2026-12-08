from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, JSON
from backend.app.memory.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MemoryItem(Base):
    __tablename__ = "memory_items"

    id = Column(Integer, primary_key=True, index=True)
    # Categories: profile, preference, mood_journal, life_event, relationship, workspace, fact, device, app
    category = Column(String(50), index=True)
    key = Column(String(100), index=True)
    value = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=_utc_now)
    updated_at = Column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)


class ConversationMessage(Base):
    __tablename__ = "conversation_messages"

    id = Column(Integer, primary_key=True, index=True)
    role = Column(String(20), nullable=False)  # "user" or "assistant"
    content = Column(Text, nullable=False)
    source = Column(String(20), default="text")  # "text", "voice", "checkin"
    mood = Column(String(40), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utc_now, index=True)


class TaskHistoryModel(Base):
    __tablename__ = "task_history"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(String(50), unique=True, index=True)
    goal = Column(Text, nullable=False)
    state = Column(String(30), nullable=False)
    plan_json = Column(JSON, nullable=True)
    steps_completed = Column(Integer, default=0)
    completion_report = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utc_now)
    completed_at = Column(DateTime(timezone=True), nullable=True)
