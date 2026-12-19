import json
import re
import time
import logging
from dataclasses import dataclass, asdict
from typing import Dict, Any, Optional, List, Tuple, AsyncIterator, Type, TypeVar
import httpx
from pydantic import BaseModel, ValidationError
from backend.app.config import settings

logger = logging.getLogger("buggy.llm_client")

T = TypeVar("T", bound=BaseModel)

SUPPORTED_PROVIDERS = ("gemini", "openai", "anthropic", "openrouter", "ollama")


@dataclass
class LLMResultMeta:
    provider: str
    model: str
    task_type: str = "general"
    used_fallback: bool = False
    latency_ms: int = 0
    offline: bool = False
    error: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


class LLMClient:
    def __init__(
        self,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
        timeout: Optional[float] = None,
        provider: Optional[str] = None,
    ):
        # If base_url is explicitly passed (e.g. unit/acceptance tests targeting a dead Ollama URL),
        # restrict this instance to that Ollama endpoint only.
        self._explicit_ollama_only = base_url is not None
        self.base_url = (base_url or settings.OLLAMA_BASE_URL).rstrip("/")
        self.model = model or settings.OLLAMA_MODEL
        self.timeout = timeout if timeout is not None else settings.OLLAMA_TIMEOUT_SECONDS
        self._provider_override = provider.lower().strip() if provider else None
        self.last_result_meta: Optional[LLMResultMeta] = None

    # ------------------------------------------------------------------
    # Provider Discovery & Routing
    # ------------------------------------------------------------------

    def _provider_api_key(self, provider: str) -> str:
        if provider == "gemini":
            return (settings.GEMINI_API_KEY or "").strip()
        if provider == "openai":
            return (settings.OPENAI_API_KEY or "").strip()
        if provider == "anthropic":
            return (settings.ANTHROPIC_API_KEY or "").strip()
        if provider == "openrouter":
            return (settings.OPENROUTER_API_KEY or "").strip()
        return ""

    def _is_provider_configured(self, provider: str) -> bool:
        if provider == "ollama":
            return True
        if not settings.LLM_CLOUD_ENABLED:
            return False
        return bool(self._provider_api_key(provider))

    def get_configured_providers(self) -> List[str]:
        if self._explicit_ollama_only:
            return ["ollama"]
        configured: List[str] = []
        for p in SUPPORTED_PROVIDERS:
            if p == "ollama":
                configured.append("ollama")
            elif self._is_provider_configured(p):
                configured.append(p)
        return configured

    def resolve_model(self, provider: str, task_type: str = "general") -> str:
        is_reasoning = task_type in ("reasoning", "planning", "coding")
        is_fast = task_type in ("fast", "intent", "extraction")

        if provider == "ollama":
            return self.model
        if is_reasoning and settings.LLM_REASONING_MODEL.strip():
            return settings.LLM_REASONING_MODEL.strip()
        if is_fast and settings.LLM_FAST_MODEL.strip():
            return settings.LLM_FAST_MODEL.strip()

        if provider == "gemini":
            return settings.GEMINI_REASONING_MODEL if is_reasoning else settings.GEMINI_MODEL
        if provider == "openai":
            return settings.OPENAI_REASONING_MODEL if is_reasoning else settings.OPENAI_MODEL
        if provider == "anthropic":
            return settings.ANTHROPIC_MODEL
        if provider == "openrouter":
            return settings.OPENROUTER_REASONING_MODEL if is_reasoning else settings.OPENROUTER_MODEL
        return self.model

    def resolve_candidate_providers(self, task_type: str = "general") -> List[str]:
        if self._explicit_ollama_only:
            return ["ollama"]

        requested = (self._provider_override or settings.LLM_PROVIDER or "auto").lower().strip()
        cloud_order = [p for p in ("gemini", "openai", "anthropic", "openrouter") if self._is_provider_configured(p)]
        all_configured = cloud_order + ["ollama"]

        if requested == "auto":
            return all_configured

        if requested in SUPPORTED_PROVIDERS and self._is_provider_configured(requested):
            if settings.LLM_ALLOW_FALLBACK:
                return [requested] + [p for p in all_configured if p != requested]
            return [requested]

        # Requested provider is unknown or missing API key — fall back gracefully if allowed
        if settings.LLM_ALLOW_FALLBACK:
            logger.debug(f"Requested provider '{requested}' is unavailable; routing via {all_configured}")
            return all_configured
        return []

    def _active_primary_provider(self) -> str:
        candidates = self.resolve_candidate_providers("general")
        return candidates[0] if candidates else "ollama"

    # ------------------------------------------------------------------
    # Health & Diagnostics (Never exposes API keys)
    # ------------------------------------------------------------------

    async def check_ollama_health(self) -> Dict[str, Any]:
        try:
            timeout_cfg = httpx.Timeout(2.0, connect=1.0)
            async with httpx.AsyncClient(timeout=timeout_cfg) as client:
                res = await client.get(f"{self.base_url}/api/tags")
                if res.status_code == 200:
                    models = [m.get("name", "") for m in res.json().get("models", [])]
                    model_found = any(self.model in m for m in models)
                    return {
                        "online": True,
                        "model_loaded": model_found,
                        "models": models,
                    }
        except Exception as e:
            logger.debug(f"Ollama health check offline: {e}")
        return {"online": False, "model_loaded": False, "models": []}

    async def check_health(self) -> Dict[str, Any]:
        ollama_info = await self.check_ollama_health()
        if self._explicit_ollama_only:
            return ollama_info

        primary = self._active_primary_provider()
        configured = self.get_configured_providers()
        cloud_configured = [p for p in configured if p != "ollama"]
        is_cloud_primary = primary != "ollama" and bool(cloud_configured)

        return {
            # Keep original Ollama keys accurate for backward compatibility
            "online": ollama_info["online"],
            "model_loaded": ollama_info["model_loaded"],
            "models": ollama_info["models"],
            # Multi-provider status keys
            "llm_online": is_cloud_primary or (ollama_info["online"] and ollama_info["model_loaded"]),
            "llm_provider": primary,
            "llm_mode": "cloud" if is_cloud_primary else ("local" if ollama_info["online"] else "offline"),
            "active_model": self.resolve_model(primary, "chat"),
            "fast_model": self.resolve_model(primary, "fast"),
            "reasoning_model": self.resolve_model(primary, "reasoning"),
            "cloud_enabled": settings.LLM_CLOUD_ENABLED,
            "configured_providers": configured,
        }

    async def get_provider_status(self) -> Dict[str, Any]:
        ollama_info = await self.check_ollama_health()
        configured = self.get_configured_providers()
        primary = self._active_primary_provider()
        providers = []

        for p in SUPPORTED_PROVIDERS:
            if p == "ollama":
                providers.append({
                    "name": "ollama",
                    "configured": True,
                    "reachable": ollama_info["online"],
                    "model_loaded": ollama_info["model_loaded"],
                    "is_cloud": False,
                    "fast_model": self.resolve_model("ollama", "fast"),
                    "reasoning_model": self.resolve_model("ollama", "reasoning"),
                    "available_models": ollama_info["models"],
                })
            else:
                is_conf = self._is_provider_configured(p)
                providers.append({
                    "name": p,
                    "configured": is_conf,
                    "reachable": is_conf,
                    "model_loaded": is_conf,
                    "is_cloud": True,
                    "fast_model": self.resolve_model(p, "fast"),
                    "reasoning_model": self.resolve_model(p, "reasoning"),
                    "available_models": [],
                })

        is_cloud_primary = primary != "ollama" and primary in configured
        mode = "cloud" if is_cloud_primary else ("local" if ollama_info["online"] else "offline")
        return {
            "requested_provider": settings.LLM_PROVIDER,
            "active_provider": primary,
            "llm_mode": mode,
            "llm_online": is_cloud_primary or (ollama_info["online"] and ollama_info["model_loaded"]),
            "cloud_enabled": settings.LLM_CLOUD_ENABLED,
            "allow_fallback": settings.LLM_ALLOW_FALLBACK,
            "default_max_tokens": settings.LLM_DEFAULT_MAX_TOKENS,
            "fast_model": self.resolve_model(primary, "fast"),
            "reasoning_model": self.resolve_model(primary, "reasoning"),
            "configured_providers": configured,
            "providers": providers,
        }

    # ------------------------------------------------------------------
    # Text Normalization & JSON Extraction
    # ------------------------------------------------------------------

    def _strip_think_tags(self, text: str) -> str:
        """Remove any <think>...</think> reasoning blocks if emitted."""
        cleaned = re.sub(r"<think>.*?</think>", "", text or "", flags=re.DOTALL)
        return cleaned.strip()

    def _extract_json(self, text: str) -> Optional[Dict[str, Any]]:
        clean = self._strip_think_tags(text)
        if not clean:
            return None

        fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", clean, re.DOTALL)
        if fence_match:
            try:
                return json.loads(fence_match.group(1))
            except json.JSONDecodeError:
                pass

        match = re.search(r"(\{.*\})", clean, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                pass

        try:
            parsed = json.loads(clean)
            return parsed if isinstance(parsed, dict) else None
        except json.JSONDecodeError:
            logger.warning(f"Failed to parse structured JSON from LLM output: {clean[:200]}")
            return None

    def _split_system_messages(self, messages: List[Dict[str, str]]) -> Tuple[str, List[Dict[str, str]]]:
        system_parts: List[str] = []
        non_system: List[Dict[str, str]] = []
        for m in messages:
            role = m.get("role", "user")
            content = m.get("content", "")
            if role == "system":
                if content:
                    system_parts.append(content)
            else:
                non_system.append({"role": role, "content": content})
        return "\n\n".join(system_parts), non_system

    # ------------------------------------------------------------------
    # Provider HTTP Adapters (Non-Streaming)
    # ------------------------------------------------------------------

    async def _call_ollama_chat(
        self,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        num_ctx: int,
        json_mode: bool,
        timeout: float,
    ) -> str:
        payload: Dict[str, Any] = {
            "model": model,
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

        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.post(f"{self.base_url}/api/chat", json=payload)
            if res.status_code == 200:
                content = res.json().get("message", {}).get("content", "")
                return self._strip_think_tags(content)
            raise RuntimeError(f"Ollama chat returned HTTP {res.status_code}: {res.text[:300]}")

    async def _call_gemini_chat(
        self,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        json_mode: bool,
        timeout: float,
    ) -> str:
        api_key = self._provider_api_key("gemini")
        system_text, non_system = self._split_system_messages(messages)
        contents = [
            {
                "role": "model" if m["role"] == "assistant" else "user",
                "parts": [{"text": m["content"]}],
            }
            for m in non_system
        ]
        if not contents:
            contents = [{"role": "user", "parts": [{"text": ""}]}]

        gen_config: Dict[str, Any] = {
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
        }
        if json_mode:
            gen_config["responseMimeType"] = "application/json"

        payload: Dict[str, Any] = {
            "contents": contents,
            "generationConfig": gen_config,
        }
        if system_text:
            payload["systemInstruction"] = {"parts": [{"text": system_text}]}

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}
        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.post(url, headers=headers, json=payload)
            if res.status_code == 200:
                data = res.json()
                candidates = data.get("candidates") or []
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts") or []
                    text = "".join(p.get("text", "") for p in parts)
                    return self._strip_think_tags(text)
                raise RuntimeError("Gemini returned no candidates.")
            raise RuntimeError(f"Gemini returned HTTP {res.status_code}: {res.text[:300]}")

    async def _call_openai_compat_chat(
        self,
        provider: str,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        json_mode: bool,
        timeout: float,
    ) -> str:
        api_key = self._provider_api_key(provider)
        base_url = (
            settings.OPENROUTER_BASE_URL if provider == "openrouter" else settings.OPENAI_BASE_URL
        ).rstrip("/")
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }
        if provider == "openrouter":
            headers["HTTP-Referer"] = "http://127.0.0.1:3000"
            headers["X-Title"] = settings.AGENT_NAME

        payload: Dict[str, Any] = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.post(f"{base_url}/chat/completions", headers=headers, json=payload)
            if res.status_code == 200:
                choices = res.json().get("choices") or []
                if choices:
                    content = choices[0].get("message", {}).get("content", "")
                    return self._strip_think_tags(content)
                raise RuntimeError(f"{provider} returned no choices.")
            raise RuntimeError(f"{provider} returned HTTP {res.status_code}: {res.text[:300]}")

    async def _call_anthropic_chat(
        self,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        timeout: float,
    ) -> str:
        api_key = self._provider_api_key("anthropic")
        system_text, non_system = self._split_system_messages(messages)
        payload: Dict[str, Any] = {
            "model": model,
            "max_tokens": max_tokens,
            "temperature": temperature,
            "messages": non_system or [{"role": "user", "content": ""}],
        }
        if system_text:
            payload["system"] = system_text

        headers = {
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.post("https://api.anthropic.com/v1/messages", headers=headers, json=payload)
            if res.status_code == 200:
                blocks = res.json().get("content") or []
                text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text")
                return self._strip_think_tags(text)
            raise RuntimeError(f"Anthropic returned HTTP {res.status_code}: {res.text[:300]}")

    async def _dispatch_chat(
        self,
        provider: str,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        num_ctx: int,
        json_mode: bool,
        timeout: float,
    ) -> str:
        if provider == "ollama":
            return await self._call_ollama_chat(model, messages, temperature, max_tokens, num_ctx, json_mode, timeout)
        if provider == "gemini":
            return await self._call_gemini_chat(model, messages, temperature, max_tokens, json_mode, timeout)
        if provider in ("openai", "openrouter"):
            return await self._call_openai_compat_chat(provider, model, messages, temperature, max_tokens, json_mode, timeout)
        if provider == "anthropic":
            return await self._call_anthropic_chat(model, messages, temperature, max_tokens, timeout)
        raise RuntimeError(f"Unsupported LLM provider: {provider}")

    # ------------------------------------------------------------------
    # Public High-Level Inference Methods
    # ------------------------------------------------------------------

    async def chat_with_meta(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
        num_ctx: Optional[int] = None,
        json_mode: bool = False,
        timeout: Optional[float] = None,
        task_type: str = "general",
    ) -> Tuple[str, LLMResultMeta]:
        candidates = self.resolve_candidate_providers(task_type)
        if not candidates:
            meta = LLMResultMeta(provider="none", model="none", task_type=task_type, offline=True, error="No LLM provider configured.")
            self.last_result_meta = meta
            raise RuntimeError("No LLM provider configured or allowed.")

        target_max_tokens = max_tokens if max_tokens is not None else settings.LLM_DEFAULT_MAX_TOKENS
        target_ctx = num_ctx if num_ctx is not None else settings.LLM_CHAT_NUM_CTX
        errors: List[str] = []

        for idx, provider in enumerate(candidates):
            model = self.resolve_model(provider, task_type)
            call_timeout = timeout if timeout is not None else (
                self.timeout if provider == "ollama" else settings.LLM_CLOUD_TIMEOUT_SECONDS
            )
            started = time.perf_counter()
            try:
                text = await self._dispatch_chat(
                    provider=provider,
                    model=model,
                    messages=messages,
                    temperature=temperature,
                    max_tokens=target_max_tokens,
                    num_ctx=target_ctx,
                    json_mode=json_mode,
                    timeout=call_timeout,
                )
                elapsed_ms = int((time.perf_counter() - started) * 1000)
                meta = LLMResultMeta(
                    provider=provider,
                    model=model,
                    task_type=task_type,
                    used_fallback=idx > 0,
                    latency_ms=elapsed_ms,
                    offline=False,
                )
                self.last_result_meta = meta
                return text, meta
            except Exception as e:
                err_msg = f"{provider} ({model}): {e}"
                errors.append(err_msg)
                logger.warning(f"LLM call failed [{err_msg}]")

        meta = LLMResultMeta(
            provider=candidates[0],
            model=self.resolve_model(candidates[0], task_type),
            task_type=task_type,
            offline=True,
            error=" | ".join(errors),
        )
        self.last_result_meta = meta
        raise RuntimeError(f"All LLM providers failed: {' | '.join(errors)}")

    async def chat(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
        num_ctx: Optional[int] = None,
        json_mode: bool = False,
        timeout: Optional[float] = None,
        task_type: str = "general",
    ) -> str:
        text, _ = await self.chat_with_meta(
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            num_ctx=num_ctx,
            json_mode=json_mode,
            timeout=timeout,
            task_type=task_type,
        )
        return text

    async def generate(
        self,
        prompt: str,
        system: Optional[str] = None,
        task_type: str = "reasoning",
        max_tokens: Optional[int] = None,
        temperature: float = 0.3,
    ) -> str:
        messages: List[Dict[str, str]] = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        return await self.chat(
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens or settings.LLM_DEFAULT_MAX_TOKENS,
            num_ctx=settings.OLLAMA_NUM_CTX,
            task_type=task_type,
        )

    async def chat_json(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
        timeout: Optional[float] = None,
        task_type: str = "general",
    ) -> Optional[Dict[str, Any]]:
        raw = await self.chat(
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens or settings.LLM_DEFAULT_MAX_TOKENS,
            json_mode=True,
            timeout=timeout,
            task_type=task_type,
        )
        return self._extract_json(raw)

    async def chat_structured(
        self,
        messages: List[Dict[str, str]],
        schema_model: Type[T],
        temperature: float = 0.4,
        max_tokens: Optional[int] = None,
        timeout: Optional[float] = None,
        task_type: str = "general",
    ) -> Tuple[Optional[T], LLMResultMeta, str]:
        """
        Calls the routed LLM in JSON mode and validates the output against a Pydantic schema.
        Returns (validated_model_or_none, result_meta, raw_text).
        """
        raw, meta = await self.chat_with_meta(
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens or settings.LLM_DEFAULT_MAX_TOKENS,
            json_mode=True,
            timeout=timeout,
            task_type=task_type,
        )
        parsed = self._extract_json(raw)
        if parsed is None:
            return None, meta, raw
        try:
            return schema_model.model_validate(parsed), meta, raw
        except ValidationError as ve:
            logger.warning(f"LLM output failed schema validation ({schema_model.__name__}): {ve}")
            return None, meta, raw

    async def generate_structured(self, prompt: str, task_type: str = "planning") -> Optional[Dict[str, Any]]:
        raw_text = await self.generate(prompt, task_type=task_type)
        return self._extract_json(raw_text)

    # ------------------------------------------------------------------
    # Streaming Chat (SSE / NDJSON normalized into plain text chunks)
    # ------------------------------------------------------------------

    async def _stream_ollama(
        self,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        num_ctx: int,
        timeout: float,
    ) -> AsyncIterator[str]:
        payload = {
            "model": model,
            "messages": messages,
            "stream": True,
            "think": False,
            "keep_alive": "15m",
            "options": {
                "num_ctx": num_ctx,
                "num_predict": max_tokens,
                "temperature": temperature,
            },
        }
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", f"{self.base_url}/api/chat", json=payload) as res:
                if res.status_code != 200:
                    body = await res.aread()
                    raise RuntimeError(f"Ollama stream HTTP {res.status_code}: {body[:200]!r}")
                async for line in res.aiter_lines():
                    if not line:
                        continue
                    try:
                        chunk = json.loads(line)
                        delta = chunk.get("message", {}).get("content", "")
                        if delta:
                            yield delta
                    except json.JSONDecodeError:
                        continue

    async def _stream_openai_compat(
        self,
        provider: str,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        timeout: float,
    ) -> AsyncIterator[str]:
        api_key = self._provider_api_key(provider)
        base_url = (
            settings.OPENROUTER_BASE_URL if provider == "openrouter" else settings.OPENAI_BASE_URL
        ).rstrip("/")
        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        if provider == "openrouter":
            headers["HTTP-Referer"] = "http://127.0.0.1:3000"
            headers["X-Title"] = settings.AGENT_NAME
        payload = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
        }
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", f"{base_url}/chat/completions", headers=headers, json=payload) as res:
                if res.status_code != 200:
                    body = await res.aread()
                    raise RuntimeError(f"{provider} stream HTTP {res.status_code}: {body[:200]!r}")
                async for line in res.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data_str = line[5:].strip()
                    if data_str == "[DONE]":
                        break
                    try:
                        obj = json.loads(data_str)
                        choices = obj.get("choices") or []
                        if choices:
                            delta = choices[0].get("delta", {}).get("content", "")
                            if delta:
                                yield delta
                    except json.JSONDecodeError:
                        continue

    async def _stream_gemini(
        self,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        timeout: float,
    ) -> AsyncIterator[str]:
        api_key = self._provider_api_key("gemini")
        system_text, non_system = self._split_system_messages(messages)
        contents = [
            {
                "role": "model" if m["role"] == "assistant" else "user",
                "parts": [{"text": m["content"]}],
            }
            for m in non_system
        ]
        payload: Dict[str, Any] = {
            "contents": contents or [{"role": "user", "parts": [{"text": ""}]}],
            "generationConfig": {"temperature": temperature, "maxOutputTokens": max_tokens},
        }
        if system_text:
            payload["systemInstruction"] = {"parts": [{"text": system_text}]}
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse"
        headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", url, headers=headers, json=payload) as res:
                if res.status_code != 200:
                    body = await res.aread()
                    raise RuntimeError(f"Gemini stream HTTP {res.status_code}: {body[:200]!r}")
                async for line in res.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    try:
                        obj = json.loads(line[5:].strip())
                        candidates = obj.get("candidates") or []
                        if candidates:
                            parts = candidates[0].get("content", {}).get("parts") or []
                            text = "".join(p.get("text", "") for p in parts)
                            if text:
                                yield text
                    except json.JSONDecodeError:
                        continue

    async def _stream_anthropic(
        self,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
        timeout: float,
    ) -> AsyncIterator[str]:
        api_key = self._provider_api_key("anthropic")
        system_text, non_system = self._split_system_messages(messages)
        payload: Dict[str, Any] = {
            "model": model,
            "max_tokens": max_tokens,
            "temperature": temperature,
            "stream": True,
            "messages": non_system or [{"role": "user", "content": ""}],
        }
        if system_text:
            payload["system"] = system_text
        headers = {
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", "https://api.anthropic.com/v1/messages", headers=headers, json=payload) as res:
                if res.status_code != 200:
                    body = await res.aread()
                    raise RuntimeError(f"Anthropic stream HTTP {res.status_code}: {body[:200]!r}")
                async for line in res.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    try:
                        obj = json.loads(line[5:].strip())
                        if obj.get("type") == "content_block_delta":
                            text = obj.get("delta", {}).get("text", "")
                            if text:
                                yield text
                    except json.JSONDecodeError:
                        continue

    async def chat_stream(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
        num_ctx: Optional[int] = None,
        timeout: Optional[float] = None,
        task_type: str = "chat",
    ) -> AsyncIterator[Dict[str, Any]]:
        """
        Yields normalized streaming events:
          {"type": "meta", "provider": ..., "model": ..., "used_fallback": ...}
          {"type": "delta", "text": ...}
          {"type": "done", "provider": ..., "model": ...}
        Falls back to the next configured provider if the first fails before emitting text.
        """
        candidates = self.resolve_candidate_providers(task_type)
        target_max_tokens = max_tokens if max_tokens is not None else settings.LLM_DEFAULT_MAX_TOKENS
        target_ctx = num_ctx if num_ctx is not None else settings.LLM_CHAT_NUM_CTX
        errors: List[str] = []

        for idx, provider in enumerate(candidates):
            model = self.resolve_model(provider, task_type)
            call_timeout = timeout if timeout is not None else (
                self.timeout if provider == "ollama" else settings.LLM_CLOUD_TIMEOUT_SECONDS
            )
            emitted_any = False
            try:
                if provider == "ollama":
                    stream = self._stream_ollama(model, messages, temperature, target_max_tokens, target_ctx, call_timeout)
                elif provider in ("openai", "openrouter"):
                    stream = self._stream_openai_compat(provider, model, messages, temperature, target_max_tokens, call_timeout)
                elif provider == "gemini":
                    stream = self._stream_gemini(model, messages, temperature, target_max_tokens, call_timeout)
                elif provider == "anthropic":
                    stream = self._stream_anthropic(model, messages, temperature, target_max_tokens, call_timeout)
                else:
                    continue

                async for delta in stream:
                    if not emitted_any:
                        emitted_any = True
                        yield {"type": "meta", "provider": provider, "model": model, "used_fallback": idx > 0}
                    yield {"type": "delta", "text": delta}

                if emitted_any:
                    self.last_result_meta = LLMResultMeta(
                        provider=provider,
                        model=model,
                        task_type=task_type,
                        used_fallback=idx > 0,
                        offline=False,
                    )
                    yield {"type": "done", "provider": provider, "model": model}
                    return
            except Exception as e:
                errors.append(f"{provider}: {e}")
                logger.warning(f"LLM stream failed for {provider} ({model}): {e}")
                if emitted_any:
                    break

        self.last_result_meta = LLMResultMeta(
            provider=candidates[0] if candidates else "none",
            model=self.resolve_model(candidates[0], task_type) if candidates else "none",
            task_type=task_type,
            offline=True,
            error=" | ".join(errors),
        )
        yield {"type": "error", "error": " | ".join(errors) if errors else "No LLM provider available."}


llm_client = LLMClient()
