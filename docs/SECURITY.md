# B.U.G.G.Y. Security & Safety Specification

---

## 1. Safety Classification Hierarchy

BUGGY strictly enforces a 3-tier permission policy governed by `backend/app/security/policy_engine.py`:

### LEVEL 1 — AUTONOMOUS (Zero Prompting)
Low-risk, read-only, or strictly non-destructive operations:
- Opening approved applications (`notepad`, `calc`, `code`, `explorer`).
- Reading permitted files and directories.
- Searching for files and project markers.
- Reading hardware and system metrics.
- Generating file organization proposals without moving items.
- Navigating to websites in the default web browser.

### LEVEL 2 — CONFIRMATION REQUIRED (User Approval Dialog)
Operations that alter existing user data or workspace state:
- Moving existing files into categorized folders.
- Renaming existing files or directories.
- Editing existing source code files.
- Installing software packages or changing configurations.
- Closing running applications.

### LEVEL 3 — EXPLICIT SAFEGUARDS (Extreme Safeguard)
Destructive or irreversible operations:
- Permanent deletion of files (`rm`, `del`).
- Formatting disk drives.
- Modifying Windows Registry.
- Privilege escalation / administrative prompts.
- Database dropping or financial transactions.

---

## 2. Directory Sandboxing
BUGGY only performs autonomous file inspection within explicitly configured directories (`PERMITTED_DIRECTORIES` in `.env`):
- `E:\B.U.G.G.Y` (Workspace)
- `C:\Users\<user>\Downloads`
- `C:\Users\<user>\Documents`

Any attempt to read or modify paths outside these designated directories automatically escalates the permission level to Level 2 (User Confirmation Required).

---

## 3. Emergency STOP Control
A dedicated, prominent **EMERGENCY STOP** button is embedded in the Command Centre interface and accessible via API (`POST /api/agent/emergency-stop`). Triggering Emergency Stop:
1. Halts active task execution immediately.
2. Aborts all pending tool executions.
3. Sets task states to `CANCELLED`.
4. Emits a safety broadcast across WebSockets.
