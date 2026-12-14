import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.agents import research_agent
from app.models.agent_task import AgentTask
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.tool_log import ToolLog
from app.models.user import User
from app.schemas.chat import ChatRequest, ChatResponse, ToolUsed

logger = logging.getLogger(__name__)

FRIENDLY_ERROR_MESSAGE = (
    "I ran into an unexpected error while researching your request. Please try again."
)


def _get_user_conversation(db: Session, user_id: int, conv_id: int) -> Conversation:
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conv_id, Conversation.user_id == user_id)
        .first()
    )
    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )
    return conversation


def _normalize_tool_input(raw_input: Any) -> dict[str, Any] | None:
    if raw_input is None or isinstance(raw_input, dict):
        return raw_input
    return {"value": raw_input}


def handle_chat(db: Session, user: User, request: ChatRequest) -> ChatResponse:
    """Process a user chat message, run the research agent, and persist history and logs."""
    if request.conversation_id is not None:
        conversation = _get_user_conversation(db, user.id, request.conversation_id)
    else:
        title = request.message.strip()[:50] or "New Conversation"
        conversation = Conversation(user_id=user.id, title=title)
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    user_message = Message(
        conversation_id=conversation.id,
        role="user",
        content=request.message,
    )
    db.add(user_message)
    db.commit()
    db.refresh(user_message)

    # Load the last 10 prior messages in chronological order for agent context.
    recent_messages = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id, Message.id != user_message.id)
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(10)
        .all()
    )
    history = [
        {"role": msg.role, "content": msg.content}
        for msg in reversed(recent_messages)
    ]

    task = AgentTask(
        conversation_id=conversation.id,
        status="running",
        steps_used=0,
    )
    db.add(task)
    db.commit()
    db.refresh(task)

    tools_used_schemas: list[ToolUsed] = []
    try:
        agent_result = research_agent.run_agent(user.id, request.message, history)
        answer = agent_result.get("answer") or ""
        raw_tools = agent_result.get("tools_used") or []

        for tool_call in raw_tools:
            tool_name = tool_call.get("tool_name", "unknown")
            raw_input = tool_call.get("input")
            duration_ms = tool_call.get("duration_ms")

            db.add(
                ToolLog(
                    task_id=task.id,
                    tool_name=tool_name,
                    input_json=_normalize_tool_input(raw_input),
                    output_text=tool_call.get("output"),
                    duration_ms=duration_ms,
                )
            )
            tools_used_schemas.append(
                ToolUsed(
                    tool_name=tool_name,
                    input=raw_input,
                    duration_ms=duration_ms,
                )
            )

        task.status = "done"
        task.steps_used = int(agent_result.get("steps_used", 0))
    except Exception:
        logger.exception(
            "Agent execution failed for conversation_id=%s task_id=%s",
            conversation.id,
            task.id,
        )
        answer = FRIENDLY_ERROR_MESSAGE
        task.status = "failed"

    task.finished_at = datetime.now(timezone.utc)
    assistant_message = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=answer,
    )
    db.add(assistant_message)
    db.commit()

    return ChatResponse(
        conversation_id=conversation.id,
        answer=answer,
        tools_used=tools_used_schemas,
    )


def list_conversations(db: Session, user: User) -> list[Conversation]:
    """Return all conversations owned by the user, newest first."""
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == user.id)
        .order_by(Conversation.created_at.desc(), Conversation.id.desc())
        .all()
    )


def get_messages(db: Session, user: User, conv_id: int) -> list[Message]:
    """Return all messages in a user-owned conversation in chronological order."""
    _get_user_conversation(db, user.id, conv_id)
    return (
        db.query(Message)
        .filter(Message.conversation_id == conv_id)
        .order_by(Message.created_at.asc(), Message.id.asc())
        .all()
    )


def delete_conversation(db: Session, user: User, conv_id: int) -> None:
    """Delete a conversation owned by the user."""
    conversation = _get_user_conversation(db, user.id, conv_id)
    db.delete(conversation)
    db.commit()
