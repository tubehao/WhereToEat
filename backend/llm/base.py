from abc import ABC, abstractmethod
from typing import AsyncIterator


class LLMProvider(ABC):
    @abstractmethod
    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> AsyncIterator[str]:
        ...

    @abstractmethod
    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        ...


def get_provider(name: str, api_key: str, **kwargs) -> LLMProvider:
    from llm.claude import ClaudeProvider
    from llm.openai_provider import OpenAIProvider
    from llm.qwen import QwenProvider

    providers = {
        "claude": ClaudeProvider,
        "openai": OpenAIProvider,
        "qwen": QwenProvider,
    }
    cls = providers.get(name)
    if not cls:
        raise ValueError(f"Unknown LLM provider: {name}")
    return cls(api_key=api_key, **kwargs)
