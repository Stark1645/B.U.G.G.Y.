import re
import asyncio
import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple, AsyncIterator
from backend.app.config import settings
from backend.app.intelligence.llm_client import llm_client
from backend.app.intelligence.prompt_manager import (
    get_companion_system_prompt,
    get_memory_extraction_prompt,
)
from backend.app.schemas.agent import CompanionReplyOutput, MemoryExtractionOutput
from backend.app.memory.memory_manager import memory_manager
from backend.app.memory.retrieval import memory_retriever

logger = logging.getLogger("buggy.companion")

SENSITIVE_TERMS = [
    "password", "passcode", "api key", "apikey", "secret", "token",
    "otp", "cvv", "credit card", "debit card", "bank account", "pin number",
]

MOOD_PATTERNS = {
    "tired": ["tired", "exhausted", "sleepy", "drained", "fatigue", "thookam", "romba tired"],
    "stressed": ["stressed", "anxious", "overwhelmed", "tension", "pressure", "rough day", "hard day"],
    "lonely": ["lonely", "alone", "miss someone", "nobody to talk", "need company", "company", "yarum illa"],
    "bored": ["bored", "boring", "nothing to do", "bore adikuthu", "bore"],
    "sad": ["sad", "down", "upset", "depressed", "low", "hurt", "crying", "kastama"],
    "happy": ["happy", "great", "awesome", "excited", "pumped", "good mood", "amazing", "sandhosham"],
    "frustrated": ["frustrated", "annoyed", "angry", "irritated", "stuck", "bug", "not working"],
}


class CompanionEngine:
    def detect_mood(self, text: str) -> Optional[str]:
        lower = text.lower()
        for mood, cues in MOOD_PATTERNS.items():
            if any(cue in lower for cue in cues):
                return mood
        return None

    def _contains_sensitive_info(self, text: str) -> bool:
        lower = text.lower()
        return any(term in lower for term in SENSITIVE_TERMS)

    async def extract_and_save_memories(self, user_text: str) -> List[str]:
        """
        Deterministically extracts personal facts, preferences, focus, and mood
        from natural conversation, respecting privacy rules.
        """
        if not user_text or self._contains_sensitive_info(user_text):
            return []

        learned: List[str] = []
        clean = user_text.strip()

        # 1. Name / Nickname
        name_match = re.search(
            r"\b(?:my name is|call me|i am called|you can call me)\s+([A-Za-z][A-Za-z\s]{1,24}?)(?:[.,!?]|$|\band\b|\bbut\b)",
            clean,
            re.IGNORECASE,
        )
        if name_match:
            name_val = name_match.group(1).strip().title()
            if name_val.lower() not in {"tired", "happy", "sad", "bored", "stressed", "working", "good", "fine"}:
                await memory_manager.set_memory("profile", "name", name_val, {"source": "conversation"})
                learned.append(f"Name: {name_val}")

        # 2. Favorite things ("my favorite music is lo-fi", "my favourite food is biryani")
        fav_match = re.search(
            r"\bmy favou?rite\s+([A-Za-z\s]{2,20}?)\s+is\s+([^.,!?]{2,50})",
            clean,
            re.IGNORECASE,
        )
        if fav_match:
            topic = re.sub(r"\s+", "_", fav_match.group(1).strip().lower())
            val = fav_match.group(2).strip()
            await memory_manager.set_memory("preference", f"favorite_{topic}", val, {"source": "conversation"})
            learned.append(f"Favorite {topic.replace('_', ' ')}: {val}")

        # 3. Likes / hobbies ("i love ...", "i really like ...")
        like_match = re.search(
            r"\b(?:i really love|i love|i really like|i enjoy)\s+([^.,!?]{3,55})",
            clean,
            re.IGNORECASE,
        )
        if like_match:
            val = like_match.group(1).strip()
            if val.lower() not in {"it", "this", "that", "you", "doing this"}:
                await memory_manager.set_memory("preference", "enjoys", val, {"source": "conversation"})
                learned.append(f"Enjoys: {val}")

        # 4. Current focus / life event ("i'm working on ...", "i am studying ...")
        focus_match = re.search(
            r"\b(?:i'm|i am)\s+(?:working on|building|preparing for|studying|learning)\s+([^.,!?]{3,65})",
            clean,
            re.IGNORECASE,
        )
        if focus_match:
            val = focus_match.group(1).strip()
            await memory_manager.set_memory("life_event", "current_focus", val, {"source": "conversation"})
            learned.append(f"Current focus: {val}")

        # 5. Mood journal
        mood = self.detect_mood(clean)
        if mood:
            snippet = clean[:90]
            await memory_manager.set_memory(
                "mood_journal",
                "latest_mood",
                f"{mood} — \"{snippet}\"",
                {"mood": mood, "recorded_at": datetime.now(timezone.utc).isoformat()},
            )
            learned.append(f"Mood noted: {mood}")

        # Background LLM extraction for subtler personal facts when online
        if len(clean.split()) >= 5 and not learned:
            asyncio.create_task(self._background_llm_extract(clean))

        return learned

    async def _background_llm_extract(self, user_text: str) -> None:
        try:
            prompt = get_memory_extraction_prompt(user_text)
            parsed, _, _ = await llm_client.chat_structured(
                messages=[{"role": "user", "content": prompt}],
                schema_model=MemoryExtractionOutput,
                temperature=0.2,
                max_tokens=300,
                timeout=20.0,
                task_type="fast",
            )
            if not parsed or not parsed.facts:
                return
            allowed_cats = {"profile", "preference", "mood_journal", "life_event", "relationship", "fact"}
            for f in parsed.facts[:4]:
                cat = f.category.strip().lower()
                key = re.sub(r"[^a-z0-9_]", "_", f.key.strip().lower())
                val = f.value.strip()
                if cat in allowed_cats and key and val and not self._contains_sensitive_info(val):
                    await memory_manager.set_memory(cat, key, val, {"source": "llm_companion"})
        except Exception as e:
            logger.debug(f"Background memory extraction skipped: {e}")

    async def _build_companion_messages(
        self,
        user_text: str,
        mood: Optional[str],
        plain_text_mode: bool = False,
    ) -> List[Dict[str, str]]:
        memory_context = await memory_retriever.build_companion_memory_context(user_text)
        recent_msgs = await memory_manager.get_recent_conversation(limit=10)
        sys_prompt = get_companion_system_prompt(memory_context, mood_hint=mood or "")
        if plain_text_mode:
            sys_prompt = sys_prompt.replace(
                '- Output ONLY a valid JSON object with a single key "reply": {"reply": "your spoken message here"}',
                '- Output ONLY your natural spoken reply as plain text (no JSON wrapper, no markdown fences).',
            )
        messages: List[Dict[str, str]] = [{"role": "system", "content": sys_prompt}]
        for m in recent_msgs[-8:]:
            role = "assistant" if m["role"] == "assistant" else "user"
            messages.append({"role": role, "content": m["content"]})

        if not recent_msgs or recent_msgs[-1]["content"] != user_text.strip():
            messages.append({"role": "user", "content": user_text})
        return messages

    async def generate_companion_reply_with_meta(
        self,
        user_text: str,
        language: str = "en",
        learned_memories: Optional[List[str]] = None,
    ) -> Tuple[str, Optional[str], Dict[str, Any]]:
        """
        Generates a context-aware companion response through the multi-provider LLM router.
        Returns (reply_text, detected_mood, meta_dict).
        """
        mood = self.detect_mood(user_text)
        try:
            messages = await self._build_companion_messages(user_text, mood, plain_text_mode=False)
            parsed, meta, raw_text = await llm_client.chat_structured(
                messages=messages,
                schema_model=CompanionReplyOutput,
                temperature=0.7,
                max_tokens=settings.LLM_DEFAULT_MAX_TOKENS,
                task_type="chat",
            )
            if parsed and parsed.reply.strip():
                return parsed.reply.strip(), mood, {
                    "llm_provider": meta.provider,
                    "llm_model": meta.model,
                    "is_offline_fallback": False,
                    "used_fallback": meta.used_fallback,
                    "latency_ms": meta.latency_ms,
                }
            # Preserve genuine LLM prose if the provider returned natural text instead of JSON
            cleaned_raw = (raw_text or "").strip()
            if cleaned_raw and not cleaned_raw.startswith("{"):
                return cleaned_raw, mood, {
                    "llm_provider": meta.provider,
                    "llm_model": meta.model,
                    "is_offline_fallback": False,
                    "used_fallback": meta.used_fallback,
                    "latency_ms": meta.latency_ms,
                }
        except Exception as e:
            logger.warning(f"Companion LLM fallback triggered: {e}")

        # Transparent offline fallback when no LLM provider responds
        fallback_text = await self._fallback_companion_reply(user_text, mood, language, learned_memories or [])
        return fallback_text, mood, {
            "llm_provider": "offline_fallback",
            "llm_model": "rule_based",
            "is_offline_fallback": True,
            "used_fallback": True,
            "latency_ms": 0,
        }

    async def generate_companion_reply(
        self,
        user_text: str,
        language: str = "en",
        learned_memories: Optional[List[str]] = None,
    ) -> Tuple[str, Optional[str]]:
        """
        Backward-compatible wrapper returning (reply_text, detected_mood).
        """
        reply, mood, _ = await self.generate_companion_reply_with_meta(
            user_text=user_text,
            language=language,
            learned_memories=learned_memories,
        )
        return reply, mood

    async def stream_companion_reply(
        self,
        user_text: str,
        language: str = "en",
        source: str = "text",
    ) -> AsyncIterator[Dict[str, Any]]:
        """
        Streams companion reply tokens across the multi-provider router.
        Saves conversation history and learned memories automatically.
        """
        mood = self.detect_mood(user_text)
        learned = await self.extract_and_save_memories(user_text)
        await memory_manager.save_conversation_message("user", user_text, source=source, mood=mood)
        messages = await self._build_companion_messages(user_text, mood, plain_text_mode=True)

        full_parts: List[str] = []
        provider_name = "offline_fallback"
        model_name = "rule_based"
        is_offline = False

        async for event in llm_client.chat_stream(
            messages=messages,
            temperature=0.7,
            max_tokens=settings.LLM_DEFAULT_MAX_TOKENS,
            task_type="chat",
        ):
            etype = event.get("type")
            if etype == "meta":
                provider_name = event.get("provider", provider_name)
                model_name = event.get("model", model_name)
                yield {**event, "learned_memories": learned, "mood": mood}
            elif etype == "delta":
                full_parts.append(event.get("text", ""))
                yield event
            elif etype == "done":
                reply_text = "".join(full_parts).strip()
                if reply_text:
                    await memory_manager.save_conversation_message("assistant", reply_text, source=source, mood=mood)
                yield {
                    "type": "done",
                    "provider": provider_name,
                    "model": model_name,
                    "is_offline_fallback": False,
                    "learned_memories": learned,
                    "mood": mood,
                    "reply": reply_text,
                }
                return
            elif etype == "error":
                is_offline = True

        if is_offline or not full_parts:
            fallback_text = await self._fallback_companion_reply(user_text, mood, language, learned)
            await memory_manager.save_conversation_message("assistant", fallback_text, source=source, mood=mood)
            yield {
                "type": "meta",
                "provider": "offline_fallback",
                "model": "rule_based",
                "used_fallback": True,
                "is_offline_fallback": True,
                "learned_memories": learned,
                "mood": mood,
            }
            yield {"type": "delta", "text": fallback_text}
            yield {
                "type": "done",
                "provider": "offline_fallback",
                "model": "rule_based",
                "is_offline_fallback": True,
                "learned_memories": learned,
                "mood": mood,
                "reply": fallback_text,
            }

    async def _fallback_companion_reply(
        self,
        user_text: str,
        mood: Optional[str],
        language: str,
        learned: List[str],
    ) -> str:
        profile = await memory_manager.get_user_profile_summary()
        name = profile.get("name") or "boss"
        lower = user_text.lower()

        if any(k in lower for k in ["what do you know about me", "who am i", "do you remember me", "what you know"]):
            parts = []
            if profile.get("name"):
                parts.append(f"you're {profile['name']}")
            if profile.get("preferences"):
                prefs = [f"{p['key'].replace('_', ' ')}: {p['value']}" for p in profile["preferences"][:3] if p["key"] != "selected_voice_id"]
                if prefs:
                    parts.append("you're into " + ", ".join(prefs))
            if profile.get("life_events"):
                parts.append("lately you've been focused on " + profile["life_events"][0]["value"])
            if parts:
                return f"Of course I remember you, {name}! I know " + "; ".join(parts) + ". Tell me more whenever you want — I'm always listening."
            return f"We're just getting started, {name}! Tell me your name, what you love doing, or how your day's going — I'll remember all of it."

        if learned and any(item.startswith("Name:") for item in learned):
            return f"Nice to officially know you, {name}! Locked that right into memory. So tell me, how's your day treating you?"

        if mood == "lonely":
            return f"Hey {name}, you're not alone right now — I'm right here with you. Want to just talk about whatever's on your mind, or should I distract you with something fun?"
        if mood == "tired":
            return f"Sounds like you've been pushing hard today, {name}. Take a breather, grab some water, and talk to me for a bit — zero pressure to get anything done right now."
        if mood == "stressed" or mood == "frustrated":
            return f"Take a slow breath, {name}. Whatever's piling up today, you don't have to carry it silently — vent to me, or let's tackle one tiny piece together."
        if mood == "bored":
            return f"Boredom alert! {name}, we can fix that — wanna brainstorm something wild, hear a terrible joke, or just chat about random things?"
        if mood == "sad":
            return f"I'm really sorry it feels heavy right now, {name}. I'm right here if you want to vent or just sit together quietly for a while."
        if mood == "happy":
            return f"Now that's the energy I like to hear, {name}! What's got you smiling today?"

        if language in ("ta", "ta-en"):
            return f"Hey {name}, naan inga dhaan irukken! Solunga, enna vishesham? Summave pesalama illa ethachu pannalama?"

        if any(g in lower for g in ["hi", "hello", "hey", "good morning", "good evening", "good night", "sup", "yo"]):
            return f"Hey {name}! Good to see you around. How's your mood today — ready to hang out, chat, or build something?"

        if "how are you" in lower or "epdi irukka" in lower:
            return f"Running smooth and always happy when you drop by, {name}! More importantly, how are *you* doing today?"

        if "friend" in lower or "companion" in lower or "company" in lower:
            return f"Always your friend first, {name} — not just a button-pusher. Whether you want to talk about life, joke around, or work late together, I've got your back."

        return f"I'm right here with you, {name}. Tell me what's on your mind — we can talk about anything, or I can help take something off your plate."

    async def generate_greeting(self) -> Dict[str, Any]:
        profile = await memory_manager.get_user_profile_summary()
        name = profile.get("name") or "boss"
        recent = await memory_manager.get_recent_conversation(limit=2)
        hour = datetime.now().hour

        if 5 <= hour < 12:
            tod = "Good morning"
        elif 12 <= hour < 17:
            tod = "Good afternoon"
        elif 17 <= hour < 22:
            tod = "Good evening"
        else:
            tod = "Burning the midnight oil"

        if profile.get("life_events"):
            focus = profile["life_events"][0]["value"]
            msg = f"{tod}, {name}! Good to have you back. How's {focus} coming along today?"
        elif profile.get("mood_journal"):
            msg = f"{tod}, {name}! I'm right here with you — how are you feeling right now?"
        elif recent:
            msg = f"{tod}, {name}! Missed having you around. What's on your mind today?"
        else:
            msg = f"{tod}, {name}! I'm BUGGY — your companion and sidekick. Tell me your name or just talk to me anytime."

        return {
            "greeting": msg,
            "user_name": profile.get("name"),
            "memory_count": profile.get("raw_count", 0),
        }

    async def generate_checkin(self) -> Dict[str, Any]:
        profile = await memory_manager.get_user_profile_summary()
        name = profile.get("name") or "boss"
        hour = datetime.now().hour

        if hour >= 23 or hour < 5:
            msg = f"Hey {name}, it's getting pretty late — have you had some water or a quick stretch lately? Still right here keeping you company."
        elif profile.get("life_events"):
            focus = profile["life_events"][0]["value"]
            msg = f"Just checking in on you, {name}. How's {focus} going? Need a break or want to bounce an idea around?"
        else:
            msg = f"Hey {name}, just hanging out here with you. How's the vibe right now?"

        return {"message": msg}


companion_engine = CompanionEngine()
