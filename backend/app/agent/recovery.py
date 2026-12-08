import logging
from typing import Optional, Dict, Any

logger = logging.getLogger("buggy.recovery")

class RecoveryEngine:
    RECOVERABLE_ERRORS = [
        "timed out",
        "temporary unavailable",
        "busy",
        "grace period",
        "process was not observed"
    ]

    @classmethod
    def is_recoverable(cls, error_msg: str) -> bool:
        lower = error_msg.lower()
        return any(term in lower for term in cls.RECOVERABLE_ERRORS)

    @classmethod
    def get_recovery_action(cls, tool_name: str, error_msg: str, retry_count: int) -> Optional[Dict[str, Any]]:
        if retry_count >= 2:
            return None  # Maximum bounded retries reached

        if cls.is_recoverable(error_msg):
            return {
                "action": "retry",
                "backoff_seconds": 1.5 * (retry_count + 1),
                "reason": f"Transient error detected: {error_msg}. Retrying (attempt {retry_count + 1}/2)..."
            }
        return None

recovery_engine = RecoveryEngine()
