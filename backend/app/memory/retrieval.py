from typing import List, Dict, Any
from backend.app.memory.memory_manager import memory_manager


class MemoryRetriever:
    async def retrieve_context_for_goal(self, goal: str) -> List[Dict[str, Any]]:
        lower_goal = goal.lower()
        goal_words = set(lower_goal.split())
        all_memories = await memory_manager.list_memories()
        relevant = []

        for m in all_memories:
            key_term = m["key"].lower()
            val_term = m["value"].lower()
            key_tokens = set(key_term.split("_"))

            # Token match with minimum word length to avoid false positives like 'id'
            if any(tok in goal_words for tok in key_tokens if len(tok) > 2):
                relevant.append(m)
            elif any(tok in goal_words for tok in val_term.split() if len(tok) > 3):
                relevant.append(m)

        return relevant

    async def build_companion_memory_context(self, user_message: str) -> str:
        """
        Builds a compact, high-signal memory snapshot about the user for BUGGY's
        companion reasoning (profile, recent moods, life events, preferences, and matches).
        """
        profile = await memory_manager.get_user_profile_summary()
        matched = await self.retrieve_context_for_goal(user_message)

        lines: List[str] = []
        if profile["name"]:
            lines.append(f"- User's name/nickname: {profile['name']}")

        # Preferences (keep top 6)
        for p in profile["preferences"][:6]:
            if p["key"] != "selected_voice_id":
                lines.append(f"- Preference ({p['key']}): {p['value']}")

        # Recent life events / current projects
        for ev in profile["life_events"][:4]:
            lines.append(f"- Context ({ev['key']}): {ev['value']}")

        # Latest mood
        if profile["mood_journal"]:
            latest_mood = profile["mood_journal"][0]
            lines.append(f"- Recent mood note: {latest_mood['value']}")

        # Workspaces / facts
        for w in profile["workspaces"][:3]:
            lines.append(f"- Workspace ({w['key']}): {w['value']}")
        for f in profile["facts"][:4]:
            lines.append(f"- Fact ({f['key']}): {f['value']}")

        # Any extra keyword matches not yet included
        seen_keys = {m["key"] for m in (profile["preferences"][:6] + profile["life_events"][:4] + profile["facts"][:4])}
        for m in matched[:4]:
            if m["key"] not in seen_keys and m["key"] != "selected_voice_id":
                lines.append(f"- Relevant memory ({m['key']}): {m['value']}")

        if not lines:
            return "Still getting to know the user — pay close attention to what they share about themselves!"
        return "\n".join(lines)


memory_retriever = MemoryRetriever()
