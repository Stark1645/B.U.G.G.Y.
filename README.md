# B.U.G.G.Y. — Buddy, Unfortunately Genius Got You
### Autonomous Personal AI Agent for Windows 11

BUGGY is an autonomous personal AI agent designed to understand user intent, plan tasks, operate the Windows computer through verified tools, verify outcomes, remember context, and independently complete approved tasks.

---

## Key Highlights

- **Not a Chatbot**: An autonomous agent with a 10-state execution machine, real OS verification, and safety policy engine.
- **Personality**: Inspired by JARVIS and FRIDAY — intelligent, witty, loyal, confident, slightly mischievous, addressing the user as "boss".
- **Local AI Brain**: Powered by local `qwen3:4b` running through Ollama on AMD Ryzen 5 CPU.
- **Multilingual Intent Engine**: Seamlessly handles English, Tamil, and Thanglish commands (e.g. *"Notepad open pannunga"*, *"Downloads clean pannu"*, *"Find my Java projects"*).
- **Voice-First Experience**: Central interactive orb with listening animations, voice synthesis, wake-word recognition, and keyboard fallback.
- **Persistent Memory**: SQLite database storing user preferences, workspace context, and task history across restarts.
- **Agent Command Centre**: High-tech, dark futuristic React dashboard (built with Webpack) with live task execution timeline, real-time WebSocket activity logs, system telemetry, and emergency STOP.

---

## Directory Structure
```
BUGGY/
├── README.md
├── requirements.txt
├── package.json
├── webpack.config.js
├── docs/                      # Full Architecture, Security, Tools, and Voice docs
├── backend/                   # FastAPI backend, Orchestrator, Tools, Memory, Voice
├── frontend/                  # React Command Centre (Webpack-based)
├── data/                      # Persistent SQLite DB (buggy_memory.db)
├── logs/                      # System and task execution logs
├── scripts/                   # Setup, Start, Stop, and Diagnostics scripts
└── tests/                     # Unit and Integration Acceptance test suite
```

---

## Quick Start

### 1. Diagnostics Check
Verify your environment, Ollama service, model presence, and Python packages:
```powershell
.\scripts\diagnostics.bat
```

### 2. Start BUGGY
Launch both the backend agent daemon and the React Command Centre:
```powershell
.\scripts\start_buggy.bat
```
Then open your browser to **`http://localhost:3000`** (or backend at `http://127.0.0.1:8000`).

### 3. Run Test Suite
```powershell
python -m pytest backend/tests
python -m pytest tests/integration/test_acceptance.py
```
