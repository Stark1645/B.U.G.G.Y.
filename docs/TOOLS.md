# B.U.G.G.Y. Registered Tool Documentation

Every Windows computer operation executed by BUGGY must pass through a tool in `backend/app/tools/registry.py`.

---

## 1. Application Tools (`backend/app/tools/applications.py`)
- `open_application(app_name: str)`: Launches an allowlisted Windows application (e.g., Notepad, Calc, Explorer, VS Code, Browser). Verifies running process using `psutil`.
- `close_application(process_name: str)`: Terminates a running process. Requires Level 2 confirmation. Verifies absence from `psutil`.
- `list_running_applications()`: Lists active desktop processes with PID and memory consumption.

---

## 2. File & Folder Tools (`backend/app/tools/files.py`)
- `find_files(query: str, search_path: Optional[str])`: Searches for files and directories matching a pattern.
- `inspect_directory(directory_path: str)`: Analyzes directory contents, subdirectories, and categorized file count.
- `safe_create_directory(directory_path: str)`: Safely creates directory inside permitted paths. Verifies disk creation.
- `preview_organize_folder(folder_path: str)`: Scans folder and groups loose files into Documents, Images, Code, Installers, Archives without moving anything.
- `execute_organize_folder(folder_path: str, _user_confirmed: bool)`: Relocates files into organized subfolders upon user confirmation. Verifies new locations.
- `read_text_file(file_path: str, max_lines: int)`: Reads text file in permitted directory safely.

---

## 3. Windows System Tools (`backend/app/tools/windows.py`)
- `get_system_info()`: Returns CPU percent, RAM used/total, Disk usage for C: and E:, Platform, and OS info.
- `list_active_windows()`: Enumerates running desktop windows and tasks.

---

## 4. Web & Browser Tools (`backend/app/tools/browser.py`)
- `open_website(url: str)`: Launches given URL in default Windows web browser.
- `web_search(query: str)`: Launches Google search query in browser.

---

## 5. Development Tools (`backend/app/tools/development.py`)
- `find_projects(language: Optional[str])`: Scans for project markers (`pom.xml`, `package.json`, `requirements.txt`).
- `inspect_project(project_path: str)`: Analyzes project root structure, git status, and key files.
- `open_in_ide(project_path: str, ide_name: str)`: Opens project directory in VS Code, Antigravity, or Explorer.
