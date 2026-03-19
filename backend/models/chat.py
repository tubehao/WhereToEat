from pydantic import BaseModel


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    session_id: str
    message: str
    context_type: str = ""  # "meetpoint" | "trip"
    context_data: dict | None = None


class SessionState(BaseModel):
    messages: list[ChatMessage] = []
    context_type: str = ""
    context_data: dict | None = None
    last_active: float = 0.0
