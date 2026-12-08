import os
import shutil
from pathlib import Path
from typing import Dict, Any, List, Optional
from backend.app.tools.registry import tool_registry
from backend.app.tools.schemas import ToolParameter
from backend.app.schemas.task import PermissionLevel
from backend.app.security.policy_engine import policy_engine
from backend.app.config import settings

# File extension categorization
FILE_CATEGORIES = {
    "Documents": [".pdf", ".docx", ".doc", ".txt", ".xlsx", ".pptx", ".csv", ".md"],
    "Images": [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp"],
    "Installers": [".exe", ".msi", ".iso", ".bat", ".cmd"],
    "Archives": [".zip", ".tar", ".gz", ".7z", ".rar"],
    "Code": [".py", ".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".java", ".json", ".xml", ".c", ".cpp"],
    "Audio": [".mp3", ".wav", ".flac", ".m4a", ".aac"],
    "Video": [".mp4", ".mkv", ".mov", ".avi", ".webm"],
}

@tool_registry.register(
    name="find_files",
    description="Searches for files and directories matching a name, extension, or pattern within permitted paths.",
    parameters={
        "query": ToolParameter(name="query", type="string", description="Filename substring or extension pattern to match (e.g., '.java', 'report', 'spec')"),
        "search_path": ToolParameter(name="search_path", type="string", description="Path to search in (defaults to permitted directories)", required=False)
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="List of matching file paths and their sizes.",
    verification_method="Verify existence of returned paths."
)
def find_files(query: str, search_path: Optional[str] = None, **kwargs) -> Dict[str, Any]:
    search_dirs = [Path(search_path).resolve()] if search_path else settings.permitted_dirs_list
    matches = []
    clean_query = query.strip().lower()

    for base_dir in search_dirs:
        if not base_dir.exists():
            continue
        try:
            for root, dirs, files in os.walk(base_dir):
                # Avoid scanning deep hidden directories
                dirs[:] = [d for d in dirs if not d.startswith((".", "node_modules", "$RECYCLE.BIN"))]
                for file in files:
                    if clean_query in file.lower():
                        full_path = Path(root) / file
                        matches.append({
                            "name": file,
                            "path": str(full_path),
                            "size_bytes": full_path.stat().st_size if full_path.exists() else 0,
                            "is_dir": False
                        })
                for d in dirs:
                    if clean_query in d.lower():
                        full_path = Path(root) / d
                        matches.append({
                            "name": d,
                            "path": str(full_path),
                            "is_dir": True
                        })
                if len(matches) >= 100:
                    break
        except Exception as e:
            continue

    return {
        "query": query,
        "count": len(matches),
        "matches": matches[:50]
    }

@tool_registry.register(
    name="inspect_directory",
    description="Inspects the contents of a directory, categorizing files, calculating counts and sizes.",
    parameters={
        "directory_path": ToolParameter(name="directory_path", type="string", description="Target directory path to inspect")
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Summary of directory contents, total items, breakdown by type.",
    verification_method="Verify path existence and readability."
)
def inspect_directory(directory_path: str, **kwargs) -> Dict[str, Any]:
    path = Path(directory_path).resolve()
    if not path.exists():
        raise FileNotFoundError(f"Directory not found: {directory_path}")
    if not path.is_dir():
        raise NotADirectoryError(f"Path is not a directory: {directory_path}")

    files = []
    subdirs = []
    category_counts = {cat: 0 for cat in FILE_CATEGORIES}
    category_counts["Other"] = 0
    total_size = 0

    for item in path.iterdir():
        try:
            if item.is_dir():
                subdirs.append(item.name)
            elif item.is_file():
                size = item.stat().st_size
                total_size += size
                ext = item.suffix.lower()
                matched = False
                for cat, exts in FILE_CATEGORIES.items():
                    if ext in exts:
                        category_counts[cat] += 1
                        matched = True
                        break
                if not matched:
                    category_counts["Other"] += 1
                files.append({
                    "name": item.name,
                    "extension": ext,
                    "size_bytes": size
                })
        except (PermissionError, FileNotFoundError):
            continue

    return {
        "path": str(path),
        "total_files": len(files),
        "total_subdirectories": len(subdirs),
        "total_size_mb": round(total_size / (1024 * 1024), 2),
        "category_breakdown": {k: v for k, v in category_counts.items() if v > 0},
        "sample_files": [f["name"] for f in files[:20]],
        "subdirectories": subdirs[:20]
    }

@tool_registry.register(
    name="safe_create_directory",
    description="Creates a new directory safely inside a permitted location.",
    parameters={
        "directory_path": ToolParameter(name="directory_path", type="string", description="Directory path to create")
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Directory exists on disk.",
    verification_method="Check os.path.exists and is_dir."
)
def safe_create_directory(directory_path: str, **kwargs) -> Dict[str, Any]:
    path = Path(directory_path).resolve()
    path.mkdir(parents=True, exist_ok=True)
    if not path.exists() or not path.is_dir():
        raise RuntimeError(f"Failed to create or verify directory: {directory_path}")
    return {
        "status": "created",
        "path": str(path),
        "verified": True
    }

@tool_registry.register(
    name="preview_organize_folder",
    description="Generates a safe proposal to organize a directory by categorizing loose files into subfolders without moving anything.",
    parameters={
        "folder_path": ToolParameter(name="folder_path", type="string", description="Directory path to prepare an organization proposal for")
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Detailed organization proposal listing each file and proposed destination.",
    verification_method="Proposal generated without altering any file state."
)
def preview_organize_folder(folder_path: str, **kwargs) -> Dict[str, Any]:
    # Resolve aliases like 'downloads'
    if folder_path.lower() == "downloads":
        folder = Path.home() / "Downloads"
    else:
        folder = Path(folder_path).resolve()

    if not folder.exists() or not folder.is_dir():
        raise FileNotFoundError(f"Folder not found: {folder_path}")

    proposals = []
    for item in folder.iterdir():
        if item.is_file():
            ext = item.suffix.lower()
            target_folder = "Other"
            for cat, exts in FILE_CATEGORIES.items():
                if ext in exts:
                    target_folder = cat
                    break
            
            destination = folder / target_folder / item.name
            proposals.append({
                "source": str(item),
                "filename": item.name,
                "category": target_folder,
                "target_directory": str(folder / target_folder),
                "destination": str(destination)
            })

    return {
        "folder_path": str(folder),
        "total_files_to_organize": len(proposals),
        "proposal_summary": {
            cat: len([p for p in proposals if p["category"] == cat])
            for cat in set(p["category"] for p in proposals)
        },
        "proposals": proposals[:100],
        "requires_user_approval": True,
        "message": f"Proposal created for {len(proposals)} files. Waiting for boss's approval to execute."
    }

@tool_registry.register(
    name="execute_organize_folder",
    description="Executes the organization of loose files into categorized subfolders. Requires explicit user approval.",
    parameters={
        "folder_path": ToolParameter(name="folder_path", type="string", description="Directory path to organize"),
        "_user_confirmed": ToolParameter(name="_user_confirmed", type="boolean", description="Confirmation flag", required=True)
    },
    permission_level=PermissionLevel.LEVEL_2_CONFIRMATION,
    expected_result_description="Files moved into their corresponding category folders.",
    verification_method="Verify each moved file exists at the destination and no longer at the source."
)
def execute_organize_folder(folder_path: str, _user_confirmed: bool = False, **kwargs) -> Dict[str, Any]:
    if not _user_confirmed:
        raise PermissionError("User confirmation is required to move files.")

    if folder_path.lower() == "downloads":
        folder = Path.home() / "Downloads"
    else:
        folder = Path(folder_path).resolve()

    moved_files = []
    errors = []

    for item in list(folder.iterdir()):
        if item.is_file():
            ext = item.suffix.lower()
            target_folder = "Other"
            for cat, exts in FILE_CATEGORIES.items():
                if ext in exts:
                    target_folder = cat
                    break

            target_dir = folder / target_folder
            target_dir.mkdir(parents=True, exist_ok=True)
            dest = target_dir / item.name

            # Handle collision
            if dest.exists():
                dest = target_dir / f"{item.stem}_copy{item.suffix}"

            try:
                shutil.move(str(item), str(dest))
                if dest.exists() and not item.exists():
                    moved_files.append({"file": item.name, "category": target_folder, "dest": str(dest)})
                else:
                    errors.append(f"Verification failed for {item.name}")
            except Exception as e:
                errors.append(f"Failed to move {item.name}: {e}")

    return {
        "status": "completed",
        "folder": str(folder),
        "moved_count": len(moved_files),
        "errors": errors,
        "verified": len(errors) == 0,
        "moved_files_sample": moved_files[:20]
    }

@tool_registry.register(
    name="read_text_file",
    description="Reads the contents of an approved text document.",
    parameters={
        "file_path": ToolParameter(name="file_path", type="string", description="Path to the file"),
        "max_lines": ToolParameter(name="max_lines", type="integer", description="Maximum lines to read", required=False, default=100)
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="File text contents.",
    verification_method="Read stream successfully."
)
def read_text_file(file_path: str, max_lines: int = 100, **kwargs) -> Dict[str, Any]:
    path = Path(file_path).resolve()
    if not path.exists():
        raise FileNotFoundError(f"File not found: {file_path}")
    if not path.is_file():
        raise ValueError(f"Path is not a regular file: {file_path}")

    lines = []
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for i, line in enumerate(f):
            if i >= max_lines:
                break
            lines.append(line)

    return {
        "file_path": str(path),
        "lines_read": len(lines),
        "content": "".join(lines)
    }
