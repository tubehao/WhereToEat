import asyncio
import json
from typing import AsyncIterator
from openai import AsyncOpenAI
from llm.base import LLMProvider


class OpenAIProvider(LLMProvider):
    def __init__(self, api_key: str, model: str = "gpt-4o"):
        self.client = AsyncOpenAI(api_key=api_key)
        self.model = model

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> AsyncIterator[str]:
        kwargs = {"model": self.model, "messages": messages, "stream": True}
        if tools:
            kwargs["tools"] = [{"type": "function", "function": t} for t in tools]
        stream = await self.client.chat.completions.create(**kwargs)
        async for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield delta.content

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        response = await asyncio.wait_for(
            self.client.chat.completions.create(
                model=self.model, messages=messages,
                tools=[{"type": "function", "function": t} for t in tools],
            ),
            timeout=30,
        )
        msg = response.choices[0].message
        result = {"text": msg.content or "", "tool_calls": []}
        for tc in msg.tool_calls or []:
            result["tool_calls"].append({
                "id": tc.id, "name": tc.function.name,
                "input": json.loads(tc.function.arguments),
            })
        return result
