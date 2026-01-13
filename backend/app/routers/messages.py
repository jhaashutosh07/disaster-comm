from fastapi import APIRouter, HTTPException
from typing import Optional
from datetime import datetime
import uuid

from ..models.schemas import MessageCreate, MessageResponse, MessageStatus

router = APIRouter(prefix="/api/messages", tags=["Messages"])

# In-memory storage (replace with Supabase in production)
messages_db: dict[str, dict] = {}


@router.post("", response_model=MessageResponse)
async def create_message(message: MessageCreate, sender_id: Optional[str] = None):
    """
    Create a new message.
    Supports offline sync via offline_id for deduplication.
    """
    # Check for duplicate offline_id
    if message.offline_id:
        for existing in messages_db.values():
            if existing.get("offline_id") == message.offline_id:
                return MessageResponse(**existing)

    message_id = str(uuid.uuid4())
    now = datetime.utcnow()

    message_data = {
        "id": message_id,
        "sender_id": sender_id,
        "recipient_id": message.recipient_id,
        "content": message.content,
        "message_type": message.message_type,
        "status": MessageStatus.SENT.value,
        "offline_id": message.offline_id,
        "created_at": now,
        "synced_at": now
    }

    messages_db[message_id] = message_data

    return MessageResponse(**message_data)


@router.get("", response_model=list[MessageResponse])
async def get_messages(
    user_id: Optional[str] = None,
    since: Optional[datetime] = None,
    limit: int = 50
):
    """Get messages, optionally filtered by user or timestamp"""
    messages = list(messages_db.values())

    if user_id:
        messages = [m for m in messages
                   if m["sender_id"] == user_id or m["recipient_id"] == user_id]

    if since:
        messages = [m for m in messages if m["created_at"] > since]

    # Sort by created_at descending
    messages.sort(key=lambda x: x["created_at"], reverse=True)

    return [MessageResponse(**m) for m in messages[:limit]]


@router.get("/{message_id}", response_model=MessageResponse)
async def get_message(message_id: str):
    """Get a specific message by ID"""
    if message_id not in messages_db:
        raise HTTPException(status_code=404, detail="Message not found")

    return MessageResponse(**messages_db[message_id])


@router.patch("/{message_id}/status")
async def update_message_status(message_id: str, status: MessageStatus):
    """Update message delivery status"""
    if message_id not in messages_db:
        raise HTTPException(status_code=404, detail="Message not found")

    messages_db[message_id]["status"] = status.value

    return {"message": "Status updated", "message_id": message_id, "status": status.value}


@router.post("/broadcast")
async def broadcast_message(content: str, message_type: str = "status_update"):
    """
    Broadcast a message to all users (for emergency announcements).
    Used by admins/NGOs.
    """
    message_id = str(uuid.uuid4())
    now = datetime.utcnow()

    message_data = {
        "id": message_id,
        "sender_id": "system",
        "recipient_id": None,  # None = broadcast
        "content": content,
        "message_type": message_type,
        "status": MessageStatus.SENT.value,
        "offline_id": None,
        "created_at": now,
        "synced_at": now
    }

    messages_db[message_id] = message_data

    return {
        "message": "Broadcast sent",
        "message_id": message_id,
        "content": content
    }
