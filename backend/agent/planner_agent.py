import json
import time
from typing import AsyncIterator

from config import settings
from llm.base import get_provider, LLMProvider
from models.chat import ChatMessage, ChatRequest, SessionState
from models.common import Location, TransportMode
from services.amap import AMapService
from agent.tools import AGENT_TOOLS
from agent.prompts import MEETPOINT_SYSTEM, TRIP_SYSTEM


_sessions: dict[str, SessionState] = {}


def get_session(session_id: str) -> SessionState:
    if session_id not in _sessions:
        _sessions[session_id] = SessionState(last_active=time.time())
    session = _sessions[session_id]
    session.last_active = time.time()
    return session


def cleanup_sessions():
    now = time.time()
    ttl = settings.session_ttl_minutes * 60
    expired = [k for k, v in _sessions.items() if now - v.last_active > ttl]
    for k in expired:
        del _sessions[k]


class PlannerAgent:
    def __init__(self):
        provider_name = settings.llm_provider
        api_keys = {
            "claude": settings.claude_api_key,
            "openai": settings.openai_api_key,
            "qwen": settings.qwen_api_key,
        }
        provider_kwargs: dict = {}
        if provider_name == "claude":
            if settings.claude_base_url:
                provider_kwargs["base_url"] = settings.claude_base_url
            if settings.claude_model:
                provider_kwargs["model"] = settings.claude_model
        self.llm: LLMProvider = get_provider(
            provider_name, api_keys.get(provider_name, ""), **provider_kwargs
        )
        self.amap = AMapService(api_key=settings.amap_api_key)

    async def chat_stream(self, request: ChatRequest) -> AsyncIterator[str]:
        session = get_session(request.session_id)

        if request.context_type:
            session.context_type = request.context_type
        if request.context_data:
            session.context_data = request.context_data

        system = MEETPOINT_SYSTEM if session.context_type == "meetpoint" else TRIP_SYSTEM
        context_str = ""
        if session.context_data:
            context_str = f"\n\n当前算法结果:\n```json\n{json.dumps(session.context_data, ensure_ascii=False, indent=2)}\n```"

        session.messages.append(ChatMessage(role="user", content=request.message))

        messages = [{"role": "user", "content": system + context_str}]
        for msg in session.messages:
            messages.append({"role": msg.role, "content": msg.content})

        full_response = ""
        max_tool_rounds = 5
        try:
            for _ in range(max_tool_rounds):
                result = await self.llm.chat_with_tools(messages, AGENT_TOOLS)

                if result["tool_calls"]:
                    for tc in result["tool_calls"]:
                        tool_result = await self.execute_tool(tc["name"], tc["input"])
                        messages.append({"role": "assistant", "content": json.dumps(result)})
                        messages.append({
                            "role": "user",
                            "content": f"Tool '{tc['name']}' returned: {json.dumps(tool_result, ensure_ascii=False)}",
                        })
                    continue

                text = result.get("text", "")
                if text:
                    full_response = text
                    yield text
                break

        except Exception as e:
            error_msg = f"AI 服务暂时不可用: {str(e)}"
            yield error_msg
            full_response = error_msg

        session.messages.append(ChatMessage(role="assistant", content=full_response))

    async def execute_tool(self, tool_name: str, params: dict) -> dict:
        if tool_name == "search_location":
            locations = await self.amap.search_location(params["keyword"])
            return {"locations": [loc.model_dump() for loc in locations]}

        elif tool_name == "calc_route":
            origin = Location(name="origin", lng=params["origin_lng"], lat=params["origin_lat"])
            dest = Location(name="dest", lng=params["dest_lng"], lat=params["dest_lat"])
            mode = TransportMode(params["mode"])
            segment = await self.amap.calc_route(origin, dest, mode)
            return segment.model_dump()

        elif tool_name == "search_restaurant":
            results = await self.amap.search_poi(
                params.get("keyword", "餐厅"),
                params["lng"], params["lat"],
                params.get("radius", 1000),
            )
            return {"restaurants": results}

        elif tool_name == "update_plan":
            return {"status": "updated", "plan": params.get("plan_json", "")}

        return {"error": f"Unknown tool: {tool_name}"}
