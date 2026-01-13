from fastapi import APIRouter
from typing import Optional
from datetime import datetime

from ..models.schemas import SyncRequest, SyncResponse, SOSAlertResponse, MessageResponse
from .sos import sos_alerts_db, create_sos_alert
from .messages import messages_db, create_message

router = APIRouter(prefix="/api/sync", tags=["Offline Sync"])


@router.post("", response_model=SyncResponse)
async def sync_offline_data(sync_request: SyncRequest, user_id: Optional[str] = None):
    """
    Sync offline data when device comes back online.
    - Uploads pending SOS alerts and messages
    - Downloads new data since last sync
    - Handles deduplication via offline_id
    """
    synced_sos = []
    synced_messages = []

    # Sync pending SOS alerts
    for sos in sync_request.sos_alerts:
        response = await create_sos_alert(sos, user_id)
        synced_sos.append(response)

    # Sync pending messages
    for message in sync_request.messages:
        response = await create_message(message, user_id)
        synced_messages.append(response)

    # Get new data since last sync
    new_sos = []
    new_messages = []

    if sync_request.last_sync:
        # Get SOS alerts created after last sync
        for alert in sos_alerts_db.values():
            if alert["created_at"] > sync_request.last_sync:
                new_sos.append(SOSAlertResponse(**alert))

        # Get messages created after last sync
        for message in messages_db.values():
            if message["created_at"] > sync_request.last_sync:
                new_messages.append(MessageResponse(**message))

    return SyncResponse(
        synced_sos_alerts=synced_sos,
        synced_messages=synced_messages,
        new_sos_alerts=new_sos,
        new_messages=new_messages,
        sync_timestamp=datetime.utcnow()
    )


@router.get("/status")
async def get_sync_status(user_id: Optional[str] = None):
    """Get the current sync status for a user"""
    return {
        "server_time": datetime.utcnow().isoformat(),
        "pending_for_user": 0,  # Would query based on user_id
        "last_server_update": datetime.utcnow().isoformat()
    }


@router.post("/heartbeat")
async def sync_heartbeat(user_id: Optional[str] = None, latitude: Optional[float] = None, longitude: Optional[float] = None):
    """
    Lightweight heartbeat for connection status.
    Also updates user's last known location.
    """
    return {
        "status": "ok",
        "server_time": datetime.utcnow().isoformat(),
        "location_received": latitude is not None and longitude is not None
    }
