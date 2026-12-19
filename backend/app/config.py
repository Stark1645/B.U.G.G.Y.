import os
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Agent Identity
    AGENT_NAME: str = "BUGGY"
    AGENT_FULL_NAME: str = "B.U.G.G.Y. — Buddy, Unfortunately Genius Got You"
    USER_TITLE: str = "boss"

    # Server Settings
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    DEBUG: bool = True

    # Multi-Provider LLM Routing Configuration
    # LLM_PROVIDER: "auto" | "ollama" | "gemini" | "openai" | "anthropic" | "openrouter"
    LLM_PROVIDER: str = "auto"
    LLM_CLOUD_ENABLED: bool = True
    LLM_ALLOW_FALLBACK: bool = True
    LLM_FAST_MODEL: str = ""
    LLM_REASONING_MODEL: str = ""
    LLM_DEFAULT_MAX_TOKENS: int = 1024
    LLM_CHAT_NUM_CTX: int = 8192

    # Local Ollama Configuration
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    OLLAMA_MODEL: str = "qwen3:4b"
    OLLAMA_TIMEOUT_SECONDS: float = 60.0
    OLLAMA_NUM_CTX: int = 8192
    OLLAMA_MODELS_PATH: str = r"E:\OllamaModels"

    # Cloud Provider Configuration (Optional — leave blank for local-only mode)
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GEMINI_REASONING_MODEL: str = "gemini-2.5-pro"

    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_REASONING_MODEL: str = "gpt-4o"

    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-sonnet-4-20250514"

    OPENROUTER_API_KEY: str = ""
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "google/gemini-2.5-flash"
    OPENROUTER_REASONING_MODEL: str = "anthropic/claude-sonnet-4"

    LLM_CLOUD_TIMEOUT_SECONDS: float = 45.0

    # Security & Permissions
    PERMITTED_DIRECTORIES: str = r"E:\B.U.G.G.Y,C:\Users\J Ruthragurubaran\Downloads,C:\Users\J Ruthragurubaran\Documents"
    ALLOW_ARBITRARY_COMMANDS: bool = False
    SAFE_MODE: bool = True

    # Database & Storage
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/buggy_memory.db"
    DATA_DIR: str = "./data"
    LOGS_DIR: str = "./logs"

    # Voice Configuration
    VOICE_ENABLED: bool = True
    VOICE_RATE: int = 160
    VOICE_VOLUME: float = 1.0
    VOICE_NAME: str = "Microsoft Zira Desktop"
    WAKE_WORD: str = "Hey BUGGY"
    SUBTITLE_VOLUME_THRESHOLD: int = 15  # Below this % (or muted), show subtitles instead of speaking

    # Logging
    LOG_LEVEL: str = "INFO"
    LOG_FILE: str = "./logs/buggy.log"

    @property
    def permitted_dirs_list(self) -> List[Path]:
        paths = []
        for p in self.PERMITTED_DIRECTORIES.split(","):
            cleaned = p.strip()
            if cleaned:
                paths.append(Path(cleaned).resolve())
        return paths

settings = Settings()
