import json
import re
import logging
from typing import Dict, Any, Optional, List
import httpx
from backend.app.config import settings

logger = logging.getLogger("buggy.llm_client")


class LLMClient:
    def __init__(
        self,
        base_url: str = settings.OLLAMA_BASE_URL,
        model: str = settings.OLLAMA_MODEL,
        timeout: float = settings.OLLAMA_TIMEOUT_SECONDS,
    ):
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout = timeout

    def _strip_think_tags(self, text: str) -> str:
        """Remove any <think>...</think> reasoning blocks if emitted."""
        cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
        return cleaned.strip()

    async def check_health(self) -> Dict[str, Any]:
        try:
            timeout_cfg = httpx.Timeout(2.0, connect=1.0)
            async with httpx.AsyncClient(timeout=timeout_cfg) as client:
                res = await client.get(f"{self.base_url}/api/tags")
                if res.status_code == 200:
                    models = [m.get("name") for m in res.json().get("models", [])]
                    model_found = any(self.model in m for m in models)
                    return {
                        "online": True,
                        "model_loaded": model_found,
                        "models": models,
                    }
        except Exception as e:
            logger.debug(f"Ollama health check offline: {e}")
        return {"online": False, "model_loaded": False, "models": []}

    async def generate(self, prompt: str, system: Optional[str] = None) -> str:
        payload: Dict[str, Any] = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "think": False,
            "keep_alive": "15m",
            "options": {
                "num_ctx": settings.OLLAMA_NUM_CTX,
                "temperature": 0.3,
            },
        }
        if system:
            payload["system"] = system

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                res = await client.post(f"{self.base_url}/api/generate", json=payload)
                if res.status_code == 200:
                    return self._strip_think_tags(res.json().get("response", ""))
                raise RuntimeError(f"Ollama returned HTTP {res.status_code}: {res.text}")
        except Exception as e:
            logger.error(f"Error querying Ollama generate: {e}")
            raise

    async def chat(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 160,
        num_ctx: int = 2048,
        json_mode: bool = False,
        timeout: Optional[float] = None,
    ) -> str:
        payload: Dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "think": False,
            "keep_alive": "15m",
            "options": {
                "num_ctx": num_ctx,
                "num_predict": max_tokens,
                "temperature": temperature,
            },
        }
        if json_mode:
            payload["format"] = "json"

        try:
            async with httpx.AsyncClient(timeout=timeout or self.timeout) as client:
                res = await client.post(f"{self.base_url}/api/chat", json=payload)
                if res.status_code == 200:
                    content = res.json().get("message", {}).get("content", "")
                    return self._strip_think_tags(content)
                raise RuntimeError(f"Ollama chat returned HTTP {res.status_code}: {res.text}")
        except Exception as e:
            logger.error(f"Error querying Ollama chat: {e}")
            raise

    async def chat_json(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 160,
        timeout: Optional[float] = None,
    ) -> Optional[Dict[str, Any]]:
        raw = await self.chat(
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
            timeout=timeout,
        )
        return self._extract_json(raw)

    async def generate_structured(self, prompt: str) -> Optional[Dict[str, Any]]:
        raw_text = await self.generate(prompt)
        return self._extract_json(raw_text)

    def _extract_json(self, text: str) -> Optional[Dict[str, Any]]:
        clean = self._strip_think_tags(text)
        fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", clean, re.DOTALL)
        if fence_match:
            candidate = fence_match.group(1)
            try:
                return json.loads(candidate)
            except json.JSONDecodeError:
                pass

        match = re.search(r"(\{.*\})", clean, re.DOTALL)
        if match:
            candidate = match.group(1)
            try:
                return json.loads(candidate)
            except json.JSONDecodeError:
                pass

        try:
            return json.loads(clean)
        except json.JSONDecodeError:
            logger.warning(f"Failed to parse structured JSON from LLM output: {clean[:200]}")
            return None


llm_client = LLMClient()
