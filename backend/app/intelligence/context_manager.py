from typing import List, Dict, Any
from datetime import datetime, timezone


class ContextManager:
    def __init__(self, max_history: int = 16):
        self.max_history = max_history
        self.conversation_history: List[Dict[str, Any]] = []
        self.active_context: Dict[str, Any] = {}

    def add_message(self, role: str, content: str) -> None:
        self.conversation_history.append({
            "role": role,
            "content": content,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        if len(self.conversation_history) > self.max_history:
            self.conversation_history.pop(0)

    def load_history(self, messages: List[Dict[str, Any]]) -> None:
        """Hydrate in-memory context from persistent SQLite conversation history."""
        self.conversation_history = [
            {
                "role": m["role"],
                "content": m["content"],
                "timestamp": m.get("created_at") or datetime.now(timezone.utc).isoformat(),
            }
            for m in messages[-self.max_history:]
        ]

    def set_context_variable(self, key: str, value: Any) -> None:
        self.active_context[key] = value

    def get_context_variable(self, key: str, default: Any = None) -> Any:
        return self.active_context.get(key, default)

    def get_formatted_context(self) -> str:
        lines = []
        if self.active_context:
            lines.append("Active Context Variables:")
            for k, v in self.active_context.items():
                lines.append(f"- {k}: {v}")
        if self.conversation_history:
            lines.append("\nRecent Interaction History:")
            for msg in self.conversation_history[-6:]:
                lines.append(f"{msg['role'].upper()}: {msg['content']}")
        return "\n".join(lines) if lines else "No prior context."


context_manager = ContextManager()
