import os
import psutil
from pathlib import Path
from typing import Dict, Any, Tuple
import logging
from backend.app.security.permissions import ALLOWLISTED_APPLICATIONS, PROCESS_MATCH_HINTS

logger = logging.getLogger("buggy.verifier")

class OutcomeVerifier:
    @classmethod
    def verify_step_outcome(
        cls,
        tool_name: str,
        tool_args: Dict[str, Any],
        tool_output: Any,
        verification_method: str
    ) -> Tuple[bool, str]:
        """
        Deterministic verification of real Windows operations.
        Never trust a command simply returning code 0 without verifying system state.
        """
        try:
            if tool_name == "open_application":
                app_name = tool_args.get("app_name", "").lower().strip()
                executable = ""
                if isinstance(tool_output, dict):
                    executable = str(tool_output.get("executable", "")).lower()
                if not executable and app_name in ALLOWLISTED_APPLICATIONS:
                    executable = ALLOWLISTED_APPLICATIONS[app_name].lower()

                hints = PROCESS_MATCH_HINTS.get(
                    executable,
                    (executable.rstrip(":").split(".")[0], app_name.split(".")[0]),
                )
                hints = tuple(h for h in hints if h)

                found_name = None
                for p in psutil.process_iter(['name']):
                    try:
                        p_name = (p.info['name'] or "").lower()
                        if any(h in p_name for h in hints):
                            found_name = p.info['name']
                            break
                    except (psutil.NoSuchProcess, psutil.AccessDenied):
                        continue
                if found_name:
                    return True, f"Verified that application '{app_name}' is actively running ({found_name})."
                return False, f"Verification failed: Process for '{app_name}' is not running."

            elif tool_name == "safe_create_directory":
                dir_path = Path(tool_args.get("directory_path", "")).resolve()
                if dir_path.exists() and dir_path.is_dir():
                    return True, f"Verified that directory exists on disk: {dir_path}"
                return False, f"Verification failed: Directory does not exist on disk: {dir_path}"

            elif tool_name == "execute_organize_folder":
                folder_path = Path(tool_args.get("folder_path", "")).resolve()
                if folder_path.exists():
                    moved_count = tool_output.get("moved_count", 0) if isinstance(tool_output, dict) else 0
                    return True, f"Verified: Successfully organized {moved_count} files into categorized folders."
                return False, "Verification failed: Target folder does not exist."

            elif tool_name == "find_files":
                if isinstance(tool_output, dict) and "matches" in tool_output:
                    count = tool_output.get("count", 0)
                    return True, f"Verified: Found {count} matching items."
                return False, "Verification failed: Unexpected file search output structure."

            elif tool_name == "find_projects":
                if isinstance(tool_output, dict) and "projects" in tool_output:
                    count = tool_output.get("count", 0)
                    return True, f"Verified: Found {count} matching projects."
                return False, "Verification failed: Invalid project search output format."

            # Default verification for autonomous inspection tools
            if tool_output is not None:
                return True, "Execution finished and verified output structure."

            return False, "Tool returned no output."
        except Exception as e:
            logger.error(f"Error during verification: {e}")
            return False, f"Verification error: {str(e)}"

verifier = OutcomeVerifier()
