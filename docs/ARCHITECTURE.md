# B.U.G.G.Y. Architecture Specification
**Buddy, Unfortunately Genius Got You — Autonomous Personal AI Agent**

---

## 1. High-Level System Architecture

BUGGY is engineered around a deterministic autonomous execution pipeline. Rather than behaving as a superficial conversational chatbot, BUGGY functions as an intelligent Windows automation orchestrator backed by a local neural model (`qwen3:4b` via Ollama) and a verified tool execution layer.

```
USER INTENT (Voice or Keyboard)
       │
       ▼
INTENT UNDERSTANDING ENGINE (Multilingual: EN, TA, Thanglish)
       │
       ▼
TASK PLANNER (Deterministic Fast-Path + Qwen3:4B Planning)
       │
       ▼
TASK DECOMPOSITION (Ordered Steps with Tool Signatures)
       │
       ▼
PERMISSION & SAFETY CHECK (Level 1, 2, 3 Risk Classification)
       │
       ▼
TOOL REGISTRY (Typed Parameters, Timeout, Sandboxing)
       │
       ▼
ACTION EXECUTION (Subprocess, psutil, Windows UI, Playwright)
       │
       ▼
RESULT OBSERVATION (State Snapshots, Metric Deltas)
       │
       ▼
VERIFICATION (Deterministic OS State Verification)
       │
       ├─── Outcome Verified ────► NEXT STEP / TASK COMPLETION
       │
       └─── Verification Failed ──► RECOVERY ENGINE (Bounded Retries)
                                       │
                                       ▼
                                 USER REPORT & SPOKEN NOTIFICATION
```

---

## 2. Core Modules

### 2.1 Agent Orchestrator (`backend/app/agent/orchestrator.py`)
- Coordinates the lifecycle from goal reception to completion.
- Dispatches planning, safety approvals, asynchronous step execution, and verbal/visual reporting.
- Handles instant command cancellation and emergency stopping.

### 2.2 Task State Machine (`backend/app/agent/task_manager.py`)
Tracks every task through immutable discrete states:
- `IDLE`: Agent is standing by for boss's instructions.
- `UNDERSTANDING`: Intent parsing and classification.
- `PLANNING`: Step-by-step goal decomposition.
- `AWAITING_APPROVAL`: Execution paused pending user confirmation.
- `EXECUTING`: Running registered tools.
- `VERIFYING`: Inspecting system state to verify actual outcome.
- `RECOVERING`: Performing bounded retries for transient errors.
- `COMPLETED`: All steps verified and reported.
- `FAILED`: Execution terminated with verified error reason.
- `CANCELLED`: Safely aborted by user or emergency stop.

### 2.3 Verification & Safety Layer (`backend/app/agent/verifier.py`, `backend/app/security/`)
- **No False Positives**: Success is never reported purely because a command was issued.
- **Physical Verification**: Every tool execution is followed by OS verification (e.g., verifying running process presence via `psutil`, verifying file paths on disk, checking directory presence).

### 2.4 Tool Registry (`backend/app/tools/registry.py`)
- Strictly forbids arbitrary command generation by LLMs.
- All actions execute through registered tools with declared schemas, timeouts, and verification routines.
