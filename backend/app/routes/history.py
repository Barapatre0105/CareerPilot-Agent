from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.user import User
from app.schemas.chat import ConversationResponse, MessageResponse
from app.services import chat_service

router = APIRouter(prefix="/api", tags=["History"])


@router.get("/conversations", response_model=list[ConversationResponse])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Conversation]:
    """List all conversations belonging to the authenticated user."""
    return chat_service.list_conversations(db, current_user)


@router.get("/conversations/{conv_id}", response_model=list[MessageResponse])
def get_conversation_messages(
    conv_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Message]:
    """Retrieve all messages for a specific user-owned conversation."""
    return chat_service.get_messages(db, current_user, conv_id)


@router.delete("/conversations/{conv_id}")
def delete_conversation(
    conv_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete a specific user-owned conversation."""
    chat_service.delete_conversation(db, current_user, conv_id)
    return {"detail": "Conversation deleted"}
