from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
from datetime import datetime
import uuid

from ..models.schemas import (
    SOSAlertCreate, SOSAlertResponse, SOSAlertUpdate,
    AlertStatus, Severity
)
from ..services.sms_gateway import sms_gateway
from ..services.notification import notification_service

router = APIRouter(prefix="/api/sos", tags=["SOS Alerts"])

# In-memory storage (replace with Supabase in production)
sos_alerts_db: dict[str, dict] = {}


@router.post("", response_model=SOSAlertResponse)
async def create_sos_alert(alert: SOSAlertCreate, user_id: Optional[str] = None):
    """
    Create a new SOS alert.
    Supports offline sync via offline_id for deduplication.
    """
    # Check for duplicate offline_id
    if alert.offline_id:
        for existing in sos_alerts_db.values():
            if existing.get("offline_id") == alert.offline_id:
                return SOSAlertResponse(**existing)

    alert_id = str(uuid.uuid4())
    now = datetime.utcnow()

    alert_data = {
        "id": alert_id,
        "user_id": user_id,
        "latitude": alert.latitude,
        "longitude": alert.longitude,
        "message": alert.message,
        "severity": alert.severity.value,
        "status": AlertStatus.PENDING.value,
        "created_at": now,
        "synced_at": now,
        "source": "app",
        "offline_id": alert.offline_id
    }

    sos_alerts_db[alert_id] = alert_data

    # Send notification to admins
    await notification_service.notify_new_sos(alert_data)

    return SOSAlertResponse(**alert_data)


@router.get("", response_model=list[SOSAlertResponse])
async def get_sos_alerts(
    status: Optional[str] = None,
    severity: Optional[str] = None,
    limit: int = 50
):
    """Get all SOS alerts with optional filtering"""
    alerts = list(sos_alerts_db.values())

    if status:
        alerts = [a for a in alerts if a["status"] == status]
    if severity:
        alerts = [a for a in alerts if a["severity"] == severity]

    # Sort by created_at descending
    alerts.sort(key=lambda x: x["created_at"], reverse=True)

    return [SOSAlertResponse(**a) for a in alerts[:limit]]


@router.get("/{alert_id}", response_model=SOSAlertResponse)
async def get_sos_alert(alert_id: str):
    """Get a specific SOS alert by ID"""
    if alert_id not in sos_alerts_db:
        raise HTTPException(status_code=404, detail="SOS alert not found")

    return SOSAlertResponse(**sos_alerts_db[alert_id])


@router.patch("/{alert_id}", response_model=SOSAlertResponse)
async def update_sos_alert(alert_id: str, update: SOSAlertUpdate):
    """Update SOS alert status or severity"""
    if alert_id not in sos_alerts_db:
        raise HTTPException(status_code=404, detail="SOS alert not found")

    alert = sos_alerts_db[alert_id]

    if update.status:
        alert["status"] = update.status.value
        await notification_service.notify_sos_update(alert_id, update.status.value)

    if update.severity:
        alert["severity"] = update.severity.value

    return SOSAlertResponse(**alert)


@router.post("/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: str, responder_id: Optional[str] = None):
    """Mark an alert as acknowledged"""
    if alert_id not in sos_alerts_db:
        raise HTTPException(status_code=404, detail="SOS alert not found")

    sos_alerts_db[alert_id]["status"] = AlertStatus.ACKNOWLEDGED.value
    await notification_service.notify_sos_update(alert_id, "acknowledged", responder_id)

    return {"message": "Alert acknowledged", "alert_id": alert_id}


@router.post("/{alert_id}/resolve")
async def resolve_alert(alert_id: str, resolution_notes: Optional[str] = None):
    """Mark an alert as resolved"""
    if alert_id not in sos_alerts_db:
        raise HTTPException(status_code=404, detail="SOS alert not found")

    sos_alerts_db[alert_id]["status"] = AlertStatus.RESOLVED.value
    sos_alerts_db[alert_id]["resolution_notes"] = resolution_notes
    await notification_service.notify_sos_update(alert_id, "resolved")

    return {"message": "Alert resolved", "alert_id": alert_id}


@router.get("/stats/summary")
async def get_sos_stats():
    """Get summary statistics for SOS alerts"""
    alerts = list(sos_alerts_db.values())

    return {
        "total": len(alerts),
        "by_status": {
            "pending": len([a for a in alerts if a["status"] == "pending"]),
            "acknowledged": len([a for a in alerts if a["status"] == "acknowledged"]),
            "responding": len([a for a in alerts if a["status"] == "responding"]),
            "resolved": len([a for a in alerts if a["status"] == "resolved"])
        },
        "by_severity": {
            "low": len([a for a in alerts if a["severity"] == "low"]),
            "medium": len([a for a in alerts if a["severity"] == "medium"]),
            "high": len([a for a in alerts if a["severity"] == "high"]),
            "critical": len([a for a in alerts if a["severity"] == "critical"])
        }
    }
