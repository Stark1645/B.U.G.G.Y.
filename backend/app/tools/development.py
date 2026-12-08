import os
import subprocess
from pathlib import Path
from typing import Dict, Any, List, Optional
from backend.app.tools.registry import tool_registry
from backend.app.tools.schemas import ToolParameter
from backend.app.schemas.task import PermissionLevel
from backend.app.config import settings

PROJECT_MARKERS = {
    "java": ["pom.xml", "build.gradle", "build.gradle.kts", ".java"],
    "python": ["requirements.txt", "pyproject.toml", "setup.py", "Pipfile", "environment.yml"],
    "javascript": ["package.json", "tsconfig.json"],
    "rust": ["Cargo.toml"],
    "go": ["go.mod"],
    "cpp": ["CMakeLists.txt", "Makefile"]
}

@tool_registry.register(
    name="find_projects",
    description="Locates programming projects (e.g. Java, Python, Node, React) by inspecting project markers in configured directories.",
    parameters={
        "language": ToolParameter(name="language", type="string", description="Language or ecosystem to look for (e.g., 'java', 'python', 'javascript', 'all')", required=False, default="all"),
        "search_path": ToolParameter(name="search_path", type="string", description="Specific root directory to scan", required=False)
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="List of detected projects with their path, type, and marker files.",
    verification_method="Verify existence of project markers at detected locations."
)
def find_projects(language: Optional[str] = "all", search_path: Optional[str] = None, **kwargs) -> Dict[str, Any]:
    search_dirs = [Path(search_path).resolve()] if search_path else settings.permitted_dirs_list
    target_lang = (language or "all").lower().strip()
    detected_projects = []

    for base_dir in search_dirs:
        if not base_dir.exists():
            continue
        try:
            for root, dirs, files in os.walk(base_dir):
                # Ignore build/cache folders
                dirs[:] = [d for d in dirs if not d.startswith((".", "node_modules", "target", "build", "dist", "venv", ".venv"))]
                root_path = Path(root)

                # Check markers
                project_types = []
                markers_found = []

                for lang_key, markers in PROJECT_MARKERS.items():
                    if target_lang != "all" and target_lang not in lang_key:
                        continue

                    for marker in markers:
                        if marker.startswith("."):
                            # Extension check
                            if any(f.endswith(marker) for f in files):
                                project_types.append(lang_key)
                                markers_found.append(marker)
                                break
                        else:
                            if marker in files:
                                project_types.append(lang_key)
                                markers_found.append(marker)
                                break

                if project_types:
                    detected_projects.append({
                        "name": root_path.name,
                        "path": str(root_path),
                        "project_types": list(set(project_types)),
                        "markers": markers_found
                    })

                if len(detected_projects) >= 50:
                    break
        except Exception:
            continue

    return {
        "language_filter": target_lang,
        "count": len(detected_projects),
        "projects": detected_projects
    }

@tool_registry.register(
    name="inspect_project",
    description="Inspects a software development project to understand its structure, files, and dependencies.",
    parameters={
        "project_path": ToolParameter(name="project_path", type="string", description="Path to the project directory")
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Detailed inspection of project directory including structure, git presence, and config files.",
    verification_method="Read project root contents safely."
)
def inspect_project(project_path: str, **kwargs) -> Dict[str, Any]:
    path = Path(project_path).resolve()
    if not path.exists() or not path.is_dir():
        raise FileNotFoundError(f"Project directory not found: {project_path}")

    files = [f.name for f in path.iterdir() if f.is_file()]
    subdirs = [d.name for d in path.iterdir() if d.is_dir()]
    has_git = (path / ".git").exists()

    detected_type = "generic"
    if "pom.xml" in files or "build.gradle" in files:
        detected_type = "Java (Maven/Gradle)"
    elif "package.json" in files:
        detected_type = "Node.js / JavaScript"
    elif "requirements.txt" in files or "pyproject.toml" in files:
        detected_type = "Python"

    return {
        "project_name": path.name,
        "project_path": str(path),
        "project_type": detected_type,
        "has_git": has_git,
        "key_files": files[:30],
        "subdirectories": subdirs[:20],
        "verified": True
    }

@tool_registry.register(
    name="open_in_ide",
    description="Opens an approved project directory in an IDE (e.g. VS Code, Antigravity, or Explorer).",
    parameters={
        "project_path": ToolParameter(name="project_path", type="string", description="Path to the project"),
        "ide_name": ToolParameter(name="ide_name", type="string", description="IDE name ('code', 'antigravity', 'explorer')", required=False, default="code")
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="IDE window opened with project folder loaded.",
    verification_method="Verify subprocess launch."
)
def open_in_ide(project_path: str, ide_name: str = "code", **kwargs) -> Dict[str, Any]:
    path = Path(project_path).resolve()
    if not path.exists():
        raise FileNotFoundError(f"Path does not exist: {project_path}")

    cmd = [ide_name, str(path)]
    try:
        subprocess.Popen(cmd, shell=True)
        return {
            "status": "opened",
            "ide": ide_name,
            "project_path": str(path),
            "verified": True,
            "message": f"Opened {path.name} in {ide_name}."
        }
    except Exception as e:
        raise RuntimeError(f"Could not open project in {ide_name}: {e}")
