from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from config import settings
from models.chat import ChatRequest
from services.amap import AMapService
from agent.planner_agent import PlannerAgent

router = APIRouter(prefix="/api", tags=["chat"])

_agent: PlannerAgent | None = None


def get_agent() -> PlannerAgent:
    global _agent
    if _agent is None:
        _agent = PlannerAgent()
    return _agent


@router.post("/chat")
async def chat(request: ChatRequest):
    agent = get_agent()

    async def event_stream():
        try:
            async for chunk in agent.chat_stream(request):
                yield f"data: {chunk}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: [ERROR] {str(e)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.get("/location/search")
async def search_location(keyword: str):
    try:
        amap = AMapService(api_key=settings.amap_api_key)
        locations = await amap.search_location(keyword)
        return {"locations": [loc.model_dump() for loc in locations]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
