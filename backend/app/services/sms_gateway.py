import uuid
import re
from datetime import datetime
from typing import Optional
import asyncio
import logging

logger = logging.getLogger(__name__)


class SMSMessage:
    def __init__(self, phone_to: str, message: str, phone_from: Optional[str] = None, direction: str = "outbound"):
        self.id = str(uuid.uuid4())
        self.phone_to = phone_to
        self.phone_from = phone_from or "+1-DISASTER-APP"
        self.message = message
        self.direction = direction  # "outbound" or "inbound"
        self.status = "pending"
        self.created_at = datetime.utcnow()
        self.sent_at: Optional[datetime] = None
        self.delivered_at: Optional[datetime] = None
        self.related_sos_id: Optional[str] = None
        self.parsed_data: Optional[dict] = None


class MockSMSGateway:
    """
    Mock SMS Gateway that simulates Twilio-like behavior.
    Easily swappable with real provider (Twilio, Africa's Talking, etc.)
    """

    def __init__(self):
        self.messages: dict[str, SMSMessage] = {}
        self.webhooks: list[dict] = []
        self._webhook_callback_url: Optional[str] = None

    def set_webhook_url(self, url: str):
        """Set the webhook URL for delivery status callbacks"""
        self._webhook_callback_url = url

    async def send_sms(self, phone_to: str, message: str, phone_from: Optional[str] = None) -> SMSMessage:
        """
        Send an SMS message (mock implementation).
        In production, replace this with actual SMS provider call.
        """
        sms = SMSMessage(phone_to=phone_to, message=message, phone_from=phone_from)
        self.messages[sms.id] = sms

        logger.info(f"[SMS GATEWAY] Sending SMS:")
        logger.info(f"  ID: {sms.id}")
        logger.info(f"  To: {phone_to}")
        logger.info(f"  From: {sms.phone_from}")
        logger.info(f"  Message: {message[:50]}...")

        # Simulate async sending
        asyncio.create_task(self._simulate_delivery(sms.id))

        sms.status = "sent"
        sms.sent_at = datetime.utcnow()

        return sms

    async def _simulate_delivery(self, sms_id: str):
        """Simulate SMS delivery with random delay"""
        await asyncio.sleep(2)  # Simulate network delay

        if sms_id in self.messages:
            sms = self.messages[sms_id]
            sms.status = "delivered"
            sms.delivered_at = datetime.utcnow()

            logger.info(f"[SMS GATEWAY] SMS {sms_id} delivered to {sms.phone_to}")

            # Trigger webhook callback
            webhook_data = {
                "sms_id": sms_id,
                "status": "delivered",
                "delivered_at": sms.delivered_at.isoformat(),
                "phone_to": sms.phone_to
            }
            self.webhooks.append(webhook_data)

    def get_sms_status(self, sms_id: str) -> Optional[dict]:
        """Get the status of an SMS message"""
        if sms_id not in self.messages:
            return None

        sms = self.messages[sms_id]
        return {
            "id": sms.id,
            "phone_to": sms.phone_to,
            "phone_from": sms.phone_from,
            "message": sms.message,
            "status": sms.status,
            "created_at": sms.created_at.isoformat(),
            "sent_at": sms.sent_at.isoformat() if sms.sent_at else None,
            "delivered_at": sms.delivered_at.isoformat() if sms.delivered_at else None
        }

    def get_all_messages(self) -> list[dict]:
        """Get all SMS messages (for debugging/admin)"""
        return [self.get_sms_status(sms_id) for sms_id in self.messages]

    def get_recent_webhooks(self, limit: int = 10) -> list[dict]:
        """Get recent webhook events"""
        return self.webhooks[-limit:]

    async def receive_inbound_sms(self, phone_from: str, phone_to: str, message: str) -> dict:
        """
        Handle inbound SMS (for SOS via SMS).
        Supports multiple formats:
        1. Pipe-delimited: "SOS|LAT|LNG|MESSAGE|USER_ID"
        2. Human-readable format from native SMS app
        3. Response messages to existing SOS alerts
        """
        logger.info(f"[SMS GATEWAY] Received inbound SMS from {phone_from}: {message}")

        # Store the inbound message
        sms = SMSMessage(
            phone_to=phone_to,
            message=message,
            phone_from=phone_from,
            direction="inbound"
        )
        sms.status = "received"
        self.messages[sms.id] = sms

        result = {
            "type": "inbound",
            "sms_id": sms.id,
            "phone_from": phone_from,
            "phone_to": phone_to,
            "message": message,
            "received_at": datetime.utcnow().isoformat(),
            "parsed": None
        }

        # Try to parse SOS format - pipe-delimited
        if message.upper().startswith("SOS") and "|" in message:
            parts = message.split("|")
            if len(parts) >= 3:
                try:
                    result["parsed"] = {
                        "type": "sos",
                        "latitude": float(parts[1]),
                        "longitude": float(parts[2]),
                        "message": parts[3] if len(parts) > 3 else "Emergency SOS",
                        "user_id": parts[4] if len(parts) > 4 else None,
                        "phone": phone_from
                    }
                    sms.parsed_data = result["parsed"]
                except (ValueError, IndexError):
                    pass

        # Try to parse human-readable SOS format from native SMS
        elif "SOS" in message.upper() or "ALERT" in message.upper():
            parsed = self._parse_human_readable_sos(message)
            if parsed:
                parsed["phone"] = phone_from
                result["parsed"] = parsed
                sms.parsed_data = parsed

        # Check if this is a response to an existing conversation
        else:
            # Look for recent outbound messages to this phone
            recent_context = self._find_conversation_context(phone_from)
            if recent_context:
                result["parsed"] = {
                    "type": "response",
                    "context": recent_context,
                    "phone": phone_from
                }
                sms.parsed_data = result["parsed"]

        return result

    def _parse_human_readable_sos(self, message: str) -> Optional[dict]:
        """
        Parse human-readable SOS message format:
        🆘 SOS ALERT
        Severity: HIGH
        Message: Need help
        Location: 40.123456, -74.123456
        Maps: https://maps.google.com/?q=40.123456,-74.123456
        From: John Doe
        Phone: +1234567890
        Time: 1/13/2026, 10:30:00 AM
        """
        try:
            parsed = {"type": "sos"}

            # Extract severity
            severity_match = re.search(r'Severity:\s*(\w+)', message, re.IGNORECASE)
            if severity_match:
                parsed["severity"] = severity_match.group(1).lower()

            # Extract message/description
            msg_match = re.search(r'Message:\s*(.+?)(?:\n|$)', message)
            if msg_match:
                parsed["message"] = msg_match.group(1).strip()

            # Extract location from "Location: LAT, LNG" format
            loc_match = re.search(r'Location:\s*([-\d.]+),\s*([-\d.]+)', message)
            if loc_match:
                parsed["latitude"] = float(loc_match.group(1))
                parsed["longitude"] = float(loc_match.group(2))

            # Or extract from Google Maps URL
            if "latitude" not in parsed:
                maps_match = re.search(r'maps\.google\.com/\?q=([-\d.]+),([-\d.]+)', message)
                if maps_match:
                    parsed["latitude"] = float(maps_match.group(1))
                    parsed["longitude"] = float(maps_match.group(2))

            # Extract sender name
            from_match = re.search(r'From:\s*(.+?)(?:\n|$)', message)
            if from_match:
                parsed["user_name"] = from_match.group(1).strip()

            # Extract phone
            phone_match = re.search(r'Phone:\s*([\+\d\s()-]+)', message)
            if phone_match:
                parsed["user_phone"] = phone_match.group(1).strip()

            # Check if this looks like an offline fallback
            if "[OFFLINE FALLBACK]" in message or "[OFFLINE" in message.upper():
                parsed["offline_fallback"] = True

            # Only return if we have location data
            if "latitude" in parsed and "longitude" in parsed:
                return parsed

            return None
        except Exception as e:
            logger.error(f"Error parsing human-readable SOS: {e}")
            return None

    def _find_conversation_context(self, phone: str) -> Optional[dict]:
        """Find recent conversation context with this phone number"""
        # Look for recent outbound messages to this phone
        recent_messages = []
        for sms_id, sms in self.messages.items():
            if sms.direction == "outbound" and sms.phone_to == phone:
                recent_messages.append({
                    "id": sms.id,
                    "message": sms.message[:100],
                    "created_at": sms.created_at.isoformat(),
                    "related_sos_id": sms.related_sos_id
                })

        if recent_messages:
            # Sort by most recent
            recent_messages.sort(key=lambda x: x["created_at"], reverse=True)
            return {
                "recent_outbound": recent_messages[:3],
                "phone": phone
            }

        return None

    def get_inbound_messages(self, limit: int = 50) -> list[dict]:
        """Get all inbound SMS messages"""
        inbound = [
            {
                "id": sms.id,
                "phone_from": sms.phone_from,
                "phone_to": sms.phone_to,
                "message": sms.message,
                "status": sms.status,
                "created_at": sms.created_at.isoformat(),
                "parsed_data": sms.parsed_data
            }
            for sms in self.messages.values()
            if sms.direction == "inbound"
        ]
        # Sort by most recent first
        inbound.sort(key=lambda x: x["created_at"], reverse=True)
        return inbound[:limit]

    def get_conversations(self, phone: str = None) -> list[dict]:
        """Get SMS conversations, optionally filtered by phone number"""
        conversations = {}

        for sms in self.messages.values():
            # Determine the other party in the conversation
            other_phone = sms.phone_from if sms.direction == "inbound" else sms.phone_to

            if phone and other_phone != phone:
                continue

            if other_phone not in conversations:
                conversations[other_phone] = {
                    "phone": other_phone,
                    "messages": [],
                    "last_message_at": None,
                    "unread_count": 0
                }

            conversations[other_phone]["messages"].append({
                "id": sms.id,
                "direction": sms.direction,
                "message": sms.message,
                "status": sms.status,
                "created_at": sms.created_at.isoformat(),
                "parsed_data": sms.parsed_data
            })

            # Update last message time
            if not conversations[other_phone]["last_message_at"] or \
               sms.created_at.isoformat() > conversations[other_phone]["last_message_at"]:
                conversations[other_phone]["last_message_at"] = sms.created_at.isoformat()

            # Count unread inbound messages
            if sms.direction == "inbound" and sms.status == "received":
                conversations[other_phone]["unread_count"] += 1

        # Sort messages within each conversation and the conversations list
        result = []
        for conv in conversations.values():
            conv["messages"].sort(key=lambda x: x["created_at"])
            result.append(conv)

        result.sort(key=lambda x: x["last_message_at"] or "", reverse=True)
        return result


# Singleton instance
sms_gateway = MockSMSGateway()
