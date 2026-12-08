import re
import logging
from backend.app.schemas.agent import IntentClassification, IntentType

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

    async def classify_intent(self, user_input: str) -> IntentClassification:
        lang = self.detect_language(user_input)
        cleaned = user_input.strip()
        lower = cleaned.lower()

        # 1. Cancellation / Emergency Stop fast path
        if any(re.search(rf"\b{term}\b", lower) for term in ["cancel", "stop", "nillu", "niruthu", "vendaam", "abort"]):
            return IntentClassification(
                intent_type=IntentType.COMMAND,
                primary_action="cancel",
                targets=["active_task"],
                confidence=1.0,
                detected_language=lang,
            )

        # 2. Direct application launch/control
        if any(term in lower for term in ["open", "launch", "start", "thira", "podu"]):
            apps = ["notepad", "calculator", "calc", "explorer", "browser", "chrome", "edge", "vscode", "terminal", "code"]
            for app in apps:
                if re.search(rf"\b{app}\b", lower):
                    return IntentClassification(
                        intent_type=IntentType.APPLICATION_OPERATION,
                        primary_action="open_application",
                        targets=[app],
                        parameters={"application": app},
                        confidence=0.95,
                        detected_language=lang,
                    )

        # 3. Folder organization
        if any(term in lower for term in ["clean", "organise", "organize", "olungu pannu", "clean pannu"]):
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

        # 4. File / project search
        if any(term in lower for term in ["find", "search", "thedu", "enga irukku", "list"]):
            if any(obj in lower for obj in ["file", "files", "project", "projects", "folder", "java", "python", "react", "code", "window", "process", "app"]):
                return IntentClassification(
                    intent_type=IntentType.FILE_OPERATION,
                    primary_action="find_files",
                    targets=["files"],
                    parameters={"query": cleaned},
                    confidence=0.90,
                    detected_language=lang,
                )

        # 5. System telemetry / diagnostics
        if any(term in lower for term in ["system info", "diagnostics", "cpu", "ram", "disk space", "specs"]):
            return IntentClassification(
                intent_type=IntentType.SYSTEM_OPERATION,
                primary_action="system_info",
                targets=["system"],
                confidence=0.95,
                detected_language=lang,
            )

        # 6. Companion / Personal Memory / Conversational check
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

        # 7. Explicit computer command vs natural conversation
        if has_action_verb:
            return IntentClassification(
                intent_type=IntentType.MULTI_STEP_GOAL if len(cleaned.split()) > 3 else IntentType.COMMAND,
                primary_action="execute_goal",
                targets=[cleaned],
                parameters={"raw_goal": cleaned},
                confidence=0.85,
                detected_language=lang,
            )

        # Default to Companion Chat so BUGGY acts like a friend instead of running random PC tools!
        return IntentClassification(
            intent_type=IntentType.COMPANION_CHAT,
            primary_action="companion_chat",
            targets=["companion"],
            parameters={"raw_text": cleaned},
            confidence=0.80,
            detected_language=lang,
        )


intent_engine = IntentEngine()
