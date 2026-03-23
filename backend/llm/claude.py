import asyncio
from typing import AsyncIterator
import anthropic
from llm.base import LLMProvider


class ClaudeProvider(LLMProvider):
    def __init__(self, api_key: str, model: str = "claude-sonnet-4-20250514", base_url: str = ""):
        client_kwargs: dict = {"api_key": api_key}
        if base_url:
            client_kwargs["base_url"] = base_url
        self.client = anthropic.AsyncAnthropic(**client_kwargs)
        self.model = model

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> AsyncIterator[str]:
        kwargs = {"model": self.model, "max_tokens": 4096, "messages": messages}
        if tools:
            kwargs["tools"] = tools
        async with self.client.messages.stream(**kwargs) as stream:
            async for text in stream.text_stream:
                yield text

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        response = await asyncio.wait_for(
            self.client.messages.create(
                model=self.model, max_tokens=4096, messages=messages, tools=tools,
            ),
            timeout=30,
        )
        result = {"text": "", "tool_calls": []}
        for block in response.content:
            if block.type == "text":
                result["text"] += block.text
            elif block.type == "tool_use":
                result["tool_calls"].append({
                    "id": block.id, "name": block.name, "input": block.input,
                })
        return result
