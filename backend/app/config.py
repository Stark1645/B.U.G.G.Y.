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

    # Ollama Configuration
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    OLLAMA_MODEL: str = "qwen3:4b"
    OLLAMA_TIMEOUT_SECONDS: float = 60.0
    OLLAMA_NUM_CTX: int = 4096
    OLLAMA_MODELS_PATH: str = r"E:\OllamaModels"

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
