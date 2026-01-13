import logging
from typing import Optional
from datetime import datetime

logger = logging.getLogger(__name__)


class NotificationService:
    """
    Service for sending notifications to admins and responders.
    Integrates with Supabase real-time for push notifications.
    """

    def __init__(self):
        self.notifications: list[dict] = []

    async def notify_new_sos(self, sos_alert: dict):
        """Notify admins and nearby responders of a new SOS alert"""
        notification = {
            "type": "new_sos",
            "title": f"New SOS Alert - {sos_alert.get('severity', 'medium').upper()}",
            "body": sos_alert.get("message", "Emergency assistance needed"),
            "data": {
                "sos_id": sos_alert.get("id"),
                "latitude": sos_alert.get("latitude"),
                "longitude": sos_alert.get("longitude"),
                "severity": sos_alert.get("severity")
            },
            "created_at": datetime.utcnow().isoformat()
        }

        self.notifications.append(notification)
        logger.info(f"[NOTIFICATION] New SOS alert: {notification['title']}")

        return notification

    async def notify_sos_update(self, sos_id: str, status: str, responder_id: Optional[str] = None):
        """Notify relevant parties of SOS status update"""
        notification = {
            "type": "sos_update",
            "title": f"SOS Update - {status.upper()}",
            "body": f"Alert {sos_id[:8]} status changed to {status}",
            "data": {
                "sos_id": sos_id,
                "status": status,
                "responder_id": responder_id
            },
            "created_at": datetime.utcnow().isoformat()
        }

        self.notifications.append(notification)
        logger.info(f"[NOTIFICATION] SOS update: {notification['title']}")

        return notification

    async def notify_responder_assigned(self, sos_id: str, responder_id: str, responder_name: str):
        """Notify user that a responder has been assigned"""
        notification = {
            "type": "responder_assigned",
            "title": "Help is on the way!",
            "body": f"{responder_name} has been assigned to assist you",
            "data": {
                "sos_id": sos_id,
                "responder_id": responder_id
            },
            "created_at": datetime.utcnow().isoformat()
        }

        self.notifications.append(notification)
        logger.info(f"[NOTIFICATION] Responder assigned: {notification['body']}")

        return notification

    def get_recent_notifications(self, limit: int = 50) -> list[dict]:
        """Get recent notifications for debugging/admin"""
        return self.notifications[-limit:]


notification_service = NotificationService()
