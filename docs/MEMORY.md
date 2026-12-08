# B.U.G.G.Y. Persistent Memory Specification

---

## 1. Persistence Layer
BUGGY uses an asynchronous SQLite database (`data/buggy_memory.db`) managed via SQLAlchemy and `aiosqlite`. Memory remains fully persistent across system reboots and agent restarts.

---

## 2. Memory Categories
Stored memories are classified into explicit categories:
1. **User Preferences**: Preferred editor (e.g., Antigravity IDE, VS Code), browser, default themes.
2. **User-Approved Facts**: Project paths, user title ("boss"), habitual commands.
3. **Workspace Configurations**: Active development projects, key dependencies.
4. **Task Execution History**: Records of past task goals, plans, completion reports, and outcomes.

---

## 3. Privacy & User Control
- **No Automatic Credential Saving**: Sensitive tokens, API keys, or passwords are never committed to memory.
- **User Inspect & Delete**: The Command Centre provides a dedicated UI tab allowing the user to view, add, or delete individual memory records at any time.
