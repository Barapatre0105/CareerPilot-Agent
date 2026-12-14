from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ChatRequest(BaseModel):
    """Incoming chat message payload from the user."""

    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: int | None = None


class ToolUsed(BaseModel):
    """Summary of a tool call executed during an agent response."""

    tool_name: str
    input: dict[str, Any] | str | None = None
    duration_ms: int | None = None

    model_config = ConfigDict(from_attributes=True)


class ChatResponse(BaseModel):
    """Agent answer and metadata returned for a chat turn."""

    conversation_id: int
    answer: str
    tools_used: list[ToolUsed] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class MessageResponse(BaseModel):
    """Serialized conversation message."""

    id: int
    role: str
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationResponse(BaseModel):
    """Serialized conversation summary."""

    id: int
    title: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
