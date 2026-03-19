import asyncio
import json
from typing import AsyncIterator
import dashscope
from llm.base import LLMProvider


class QwenProvider(LLMProvider):
    def __init__(self, api_key: str, model: str = "qwen-max"):
        dashscope.api_key = api_key
        self.model = model

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> AsyncIterator[str]:
        def _call():
            from dashscope import Generation
            return Generation.call(
                model=self.model, messages=messages,
                result_format="message", stream=True,
            )
        responses = await asyncio.to_thread(_call)
        for resp in responses:
            if resp.output and resp.output.choices:
                delta = resp.output.choices[0].message
                if hasattr(delta, "content") and delta.content:
                    yield delta.content

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        def _call():
            from dashscope import Generation
            return Generation.call(
                model=self.model, messages=messages,
                tools=tools, result_format="message",
            )
        resp = await asyncio.to_thread(_call)
        msg = resp.output.choices[0].message
        result = {"text": msg.get("content", "") or "", "tool_calls": []}
        for tc in msg.get("tool_calls", []) or []:
            result["tool_calls"].append({
                "id": tc.get("id", ""), "name": tc["function"]["name"],
                "input": json.loads(tc["function"]["arguments"]) if isinstance(tc["function"]["arguments"], str) else tc["function"]["arguments"],
            })
        return result
