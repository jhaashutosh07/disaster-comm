from fastapi import APIRouter, HTTPException, Body
from typing import Optional
from datetime import datetime
from pydantic import BaseModel

from ..models.schemas import SMSRequest, SMSResponse, SMSWebhook
from ..services.sms_gateway import sms_gateway
from .sos import sos_alerts_db, create_sos_alert
from ..models.schemas import SOSAlertCreate, Severity

router = APIRouter(prefix="/api/sms", tags=["SMS Gateway"])


class InboundSMSRequest(BaseModel):
    phone_from: str
    phone_to: str = "+1-DISASTER-APP"
    message: str


@router.post("/send", response_model=SMSResponse)
async def send_sms(request: SMSRequest):
    """
    Send an SMS via the mock gateway.
    In production, this would integrate with Twilio/Africa's Talking.
    """
    sms = await sms_gateway.send_sms(
        phone_to=request.phone_to,
        message=request.message,
        phone_from=request.phone_from
    )

    return SMSResponse(
        id=sms.id,
        status=sms.status,
        phone_to=sms.phone_to,
        message=sms.message,
        created_at=sms.created_at
    )


@router.get("/status/{sms_id}")
async def get_sms_status(sms_id: str):
    """Get the delivery status of an SMS"""
    status = sms_gateway.get_sms_status(sms_id)

    if not status:
        raise HTTPException(status_code=404, detail="SMS not found")

    return status


@router.get("/messages")
async def get_all_sms_messages():
    """Get all SMS messages (admin/debug endpoint)"""
    return sms_gateway.get_all_messages()


@router.post("/webhook")
async def handle_sms_webhook(webhook: SMSWebhook):
    """
    Handle webhook callbacks from SMS provider.
    Used for delivery status updates.
    """
    return {
        "received": True,
        "sms_id": webhook.sms_id,
        "status": webhook.status
    }


@router.get("/webhooks/recent")
async def get_recent_webhooks(limit: int = 10):
    """Get recent webhook events (for debugging)"""
    return sms_gateway.get_recent_webhooks(limit)


@router.post("/inbound")
async def receive_inbound_sms(request: InboundSMSRequest):
    """
    Receive inbound SMS (SOS via SMS when internet is down).
    Supports multiple formats:
    1. Pipe-delimited: "SOS|LAT|LNG|MESSAGE|USER_ID"
    2. Human-readable format from native SMS apps
    3. Response messages to existing conversations
    """
    result = await sms_gateway.receive_inbound_sms(
        request.phone_from,
        request.phone_to,
        request.message
    )

    # If parsed as SOS, create an SOS alert
    if result.get("parsed") and result["parsed"].get("type") == "sos":
        parsed = result["parsed"]

        # Map severity string to enum
        severity_map = {
            "low": Severity.LOW,
            "medium": Severity.MEDIUM,
            "high": Severity.HIGH,
            "critical": Severity.CRITICAL
        }
        severity = severity_map.get(parsed.get("severity", "high"), Severity.HIGH)

        # Build message with additional context
        sos_message = parsed.get("message", "SOS via SMS")
        if parsed.get("user_name"):
            sos_message = f"[From: {parsed['user_name']}] {sos_message}"
        if parsed.get("offline_fallback"):
            sos_message = f"[OFFLINE FALLBACK] {sos_message}"

        # Create SOS alert from SMS
        sos_create = SOSAlertCreate(
            latitude=parsed["latitude"],
            longitude=parsed["longitude"],
            message=sos_message,
            severity=severity
        )

        sos_response = await create_sos_alert(sos_create, user_id=parsed.get("user_id"))

        result["sos_alert_created"] = True
        result["sos_alert_id"] = sos_response.id
        result["sos_severity"] = severity.value

    return result


@router.get("/inbound")
async def get_inbound_messages(limit: int = 50):
    """Get all inbound SMS messages"""
    return sms_gateway.get_inbound_messages(limit)


@router.get("/conversations")
async def get_conversations(phone: Optional[str] = None):
    """
    Get SMS conversations.
    Optionally filter by phone number.
    """
    return sms_gateway.get_conversations(phone)


@router.get("/conversations/{phone}")
async def get_conversation_with_phone(phone: str):
    """Get conversation history with a specific phone number"""
    conversations = sms_gateway.get_conversations(phone)
    if not conversations:
        return {"phone": phone, "messages": [], "unread_count": 0}
    return conversations[0]


@router.post("/reply")
async def send_reply(phone_to: str, message: str, sos_alert_id: Optional[str] = None):
    """
    Send a reply to an SMS conversation.
    Optionally link to an SOS alert for context tracking.
    """
    sms = await sms_gateway.send_sms(
        phone_to=phone_to,
        message=message
    )

    if sos_alert_id:
        sms.related_sos_id = sos_alert_id

    return SMSResponse(
        id=sms.id,
        status=sms.status,
        phone_to=sms.phone_to,
        message=sms.message,
        created_at=sms.created_at
    )


@router.post("/queue")
async def queue_sms_for_later(request: SMSRequest, priority: str = "normal"):
    """
    Queue an SMS for later sending.
    Useful for batch processing or delayed notifications.
    """
    # In production, this would add to a persistent queue (Redis, SQS, etc.)
    return {
        "queued": True,
        "phone_to": request.phone_to,
        "priority": priority,
        "message_preview": request.message[:50] + "..." if len(request.message) > 50 else request.message
    }


@router.post("/simulate-inbound")
async def simulate_inbound_sms(request: InboundSMSRequest):
    """
    Simulate receiving an inbound SMS (for testing).
    This is useful for testing the SOS parsing from native SMS apps.
    """
    return await receive_inbound_sms(request)
