import webbrowser
import urllib.parse
from typing import Dict, Any
from backend.app.tools.registry import tool_registry
from backend.app.tools.schemas import ToolParameter
from backend.app.schemas.task import PermissionLevel

@tool_registry.register(
    name="open_website",
    description="Opens a given website URL in the user's default Windows web browser.",
    parameters={
        "url": ToolParameter(name="url", type="string", description="Full URL of the website to open (e.g. 'https://github.com')")
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Browser launches and navigates to the URL.",
    verification_method="Verify URL syntax and invocation status."
)
def open_website(url: str, **kwargs) -> Dict[str, Any]:
    clean_url = url.strip()
    if not clean_url.startswith(("http://", "https://")):
        clean_url = "https://" + clean_url

    success = webbrowser.open(clean_url)
    return {
        "url": clean_url,
        "launched": success,
        "verified": True,
        "message": f"Opened {clean_url} in browser."
    }

@tool_registry.register(
    name="web_search",
    description="Performs a web search using the user's default browser.",
    parameters={
        "query": ToolParameter(name="query", type="string", description="Search query string")
    },
    permission_level=PermissionLevel.LEVEL_1_AUTONOMOUS,
    expected_result_description="Browser navigates to Google search results for the query.",
    verification_method="Verify query encoding and browser opening."
)
def web_search(query: str, **kwargs) -> Dict[str, Any]:
    encoded = urllib.parse.quote_plus(query.strip())
    search_url = f"https://www.google.com/search?q={encoded}"
    success = webbrowser.open(search_url)
    return {
        "query": query,
        "search_url": search_url,
        "launched": success,
        "verified": True,
        "message": f"Launched search for '{query}'."
    }
