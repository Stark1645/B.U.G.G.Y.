import re
import logging
from backend.app.schemas.agent import IntentClassification, IntentType
from backend.app.security.permissions import ALLOWLISTED_APPLICATIONS
from backend.app.intelligence.llm_client import llm_client
from backend.app.intelligence.prompt_manager import get_intent_classification_prompt
from backend.app.tools.registry import tool_registry

logger = logging.getLogger("buggy.intent")


class IntentEngine:
    # Tamil / Thanglish keywords dictionary
    THANGLISH_MAP = {
        "open": ["open", "thira", "thiravavum", "podu"],
        "close": ["close", "moodu", "moodavum", "niruthi"],
        "clean": ["clean", "organise", "organize", "seri pannu", "clean pannu", "olungu pannu"],
        "find": ["find", "search", "thedu", "enga irukku", "kaanum"],
        "show": ["show", "kaatu", "paaru", "display"],
        "stop": ["stop", "cancel", "nillu", "vendaam", "niruthu"],
    }

    ACTION_VERBS = [
        "open ", "launch ", "start ", "close ", "kill ", "clean ", "organise ", "organize ",
        "find ", "search ", "list ", "inspect ", "create folder", "create directory",
        "mkdir ", "read file", "open website", "browse ", "google ", "thira", "moodu",
        "pannu", "thedu", "enga irukku", "system info", "diagnostics", "specs",
        "running apps", "active windows", "processes",
    ]

    # Requests that need real LLM thinking (no direct tool yet) rather than dumb task errors
    CONVERSATIONAL_OR_UNSUPPORTED_CUES = [
        "send a message", "send message", "text ", "message to ", "whatsapp message",
        "send mail", "send an email", "send email", "mail to ", "email to ", "draft ",
        "record ", "start recording", "stop recording", "screen record", "voice record",
        "remind me", "set alarm", "set timer", "suggest ", "should i ", "how do i ",
        "explain ", "why ", "what is ", "help me think", "advice", "recommend",
    ]

    COMPANION_CUES = [
        "hi", "hello", "hey", "yo", "sup", "good morning", "good afternoon",
        "good evening", "good night", "how are you", "how r u", "epdi irukka",
        "epdi irukinga", "thank", "thanks", "sorry", "buddy", "friend", "companion",
        "company", "lonely", "alone", "bored", "bore", "tired", "sleepy", "sad",
        "stressed", "upset", "happy", "excited", "my name is", "call me",
        "i love ", "i like ", "my favorite", "my favourite", "i am working on",
        "i'm working on", "i feel ", "i'm feeling", "i am feeling", "joke",
        "chat", "talk to me", "hang out", "miss you", "what do you know about me",
        "who am i", "do you remember", "remember that",
    ]

    def detect_language(self, text: str) -> str:
        if any("\u0B80" <= char <= "\u0BFF" for char in text):
            return "ta"

        lower = text.lower()
        thanglish_tokens = [
            "pannu", "pannunga", "irukku", "irukka", "irukinga", "paaru",
            "thedu", "thira", "moodu", "enga", "vendaam", "olungu", "adikuthu",
            "naan", "sollu", "solunga", "pesalama", "sandhosham", "kastama",
        ]
        if any(tok in lower for tok in thanglish_tokens):
            return "ta-en"

        return "en"

    async def classify_intent(self, user_input: str, use_llm: bool = True) -> IntentClassification:
        lang = self.detect_language(user_input)
        cleaned = user_input.strip()
        lower = cleaned.lower()

        # 1. Cancellation / Emergency Stop fast path
        if any(re.search(rf"\b{term}\b", lower) for term in ["cancel", "stop", "nillu", "niruthu", "vendaam", "abort"]) and not any(
            k in lower for k in ["recording", "record"]
        ):
            return IntentClassification(
                intent_type=IntentType.COMMAND,
                primary_action="cancel",
                targets=["active_task"],
                confidence=1.0,
                detected_language=lang,
            )

        is_compound = bool(re.search(r"\b(?:and|then)\b", lower))
        has_msg_or_unsupported_cue = any(cue in lower for cue in self.CONVERSATIONAL_OR_UNSUPPORTED_CUES)

        # 2. Fast-path single allowlisted app launch (only when unambiguous & not compound/message)
        if (
            not is_compound
            and not has_msg_or_unsupported_cue
            and any(re.search(rf"\b{term}\b", lower) for term in ["open", "launch", "start", "thira", "podu"])
            and len(cleaned.split()) <= 5
        ):
            for app in sorted(ALLOWLISTED_APPLICATIONS.keys(), key=len, reverse=True):
                if re.search(rf"\b{re.escape(app)}\b", lower):
                    return IntentClassification(
                        intent_type=IntentType.APPLICATION_OPERATION,
                        primary_action="open_application",
                        targets=[app],
                        parameters={"application": app},
                        confidence=0.95,
                        detected_language=lang,
                    )

        # 3. Fast-path folder organization (simple direct request)
        if not is_compound and any(term in lower for term in ["clean", "organise", "organize", "olungu pannu", "clean pannu"]):
            if any(loc in lower for loc in ["download", "folder", "directory", "files", "desktop", "documents", "workspace"]):
                target = "downloads" if "download" in lower else "workspace"
                return IntentClassification(
                    intent_type=IntentType.FILE_OPERATION,
                    primary_action="organize_folder",
                    targets=[target],
                    parameters={"folder": target},
                    confidence=0.95,
                    detected_language=lang,
                )

        # 4. Fast-path system telemetry / diagnostics
        if not is_compound and any(term in lower for term in ["system info", "diagnostics", "cpu", "ram", "disk space", "specs"]):
            return IntentClassification(
                intent_type=IntentType.SYSTEM_OPERATION,
                primary_action="system_info",
                targets=["system"],
                confidence=0.95,
                detected_language=lang,
            )

        # 5. Fast-path direct file/project search
        if not is_compound and not has_msg_or_unsupported_cue and any(term in lower for term in ["find", "search", "thedu", "enga irukku", "list"]):
            if any(obj in lower for obj in ["file", "files", "project", "projects", "folder", "java", "python", "react", "code", "window", "process", "app"]):
                return IntentClassification(
                    intent_type=IntentType.FILE_OPERATION,
                    primary_action="find_files",
                    targets=["files"],
                    parameters={"query": cleaned},
                    confidence=0.90,
                    detected_language=lang,
                )

        # 6. Semantic LLM-backed understanding via fast model (handles any phrasing, Tamil/Thanglish, drafts, unsupported tools)
        if use_llm:
            llm_intent = await self._classify_with_llm(cleaned, lang)
            if llm_intent is not None:
                return llm_intent

        # 7. Deterministic offline fallback rules
        return self._deterministic_fallback(cleaned, lower, lang, has_msg_or_unsupported_cue)

    async def _classify_with_llm(self, cleaned: str, lang: str):
        try:
            tools_list = tool_registry.list_tools()
            tools_summary = ", ".join(
                f"{t['name']}: {t.get('description', '')}" for t in tools_list
            ) or "open_application, get_system_info, find_files, find_projects"
            apps_summary = ", ".join(sorted(set(ALLOWLISTED_APPLICATIONS.keys())))
            prompt = get_intent_classification_prompt(cleaned, tools_summary, apps_summary)

            parsed, _, _ = await llm_client.chat_structured(
                messages=[{"role": "user", "content": prompt}],
                schema_model=IntentClassification,
                temperature=0.1,
                max_tokens=240,
                timeout=10.0,
                task_type="fast",
            )
            if parsed is not None:
                if not parsed.detected_language:
                    parsed.detected_language = lang
                return parsed
        except Exception as e:
            logger.debug(f"LLM intent classification skipped (using fallback): {e}")
        return None

    def _deterministic_fallback(
        self,
        cleaned: str,
        lower: str,
        lang: str,
        has_msg_or_unsupported_cue: bool,
    ) -> IntentClassification:
        if has_msg_or_unsupported_cue:
            return IntentClassification(
                intent_type=IntentType.COMPANION_CHAT,
                primary_action="companion_chat",
                targets=["companion"],
                parameters={"raw_text": cleaned},
                confidence=0.88,
                detected_language=lang,
            )

        has_action_verb = any(verb in lower for verb in self.ACTION_VERBS)
        has_companion_cue = any(cue in lower for cue in self.COMPANION_CUES)

        if has_companion_cue and not has_action_verb:
            is_memory_share = any(
                k in lower for k in ["my name is", "call me", "i love", "i like", "my favorite", "my favourite", "i'm working on", "i am working on", "i feel", "i'm feeling"]
            )
            return IntentClassification(
                intent_type=IntentType.MEMORY_SHARE if is_memory_share else IntentType.COMPANION_CHAT,
                primary_action="companion_chat",
                targets=["companion"],
                parameters={"raw_text": cleaned},
                confidence=0.92,
                detected_language=lang,
            )

        if has_action_verb:
            return IntentClassification(
                intent_type=IntentType.MULTI_STEP_GOAL if len(cleaned.split()) > 3 else IntentType.COMMAND,
                primary_action="execute_goal",
                targets=[cleaned],
                parameters={"raw_goal": cleaned},
                confidence=0.82,
                detected_language=lang,
            )

        return IntentClassification(
            intent_type=IntentType.COMPANION_CHAT,
            primary_action="companion_chat",
            targets=["companion"],
            parameters={"raw_text": cleaned},
            confidence=0.80,
            detected_language=lang,
        )


intent_engine = IntentEngine()
