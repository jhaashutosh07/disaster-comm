from fastapi import APIRouter, HTTPException
from typing import Optional
from datetime import datetime
import uuid

from ..models.schemas import (
    ResponderCreate, ResponderResponse, ResponderLocationUpdate,
    AssignResponderRequest, SOSAlertResponse
)
from ..services.notification import notification_service
from .sos import sos_alerts_db

router = APIRouter(prefix="/api/admin", tags=["Admin Dashboard"])

# In-memory storage (replace with Supabase in production)
responders_db: dict[str, dict] = {}
assignments_db: dict[str, list[str]] = {}  # sos_id -> [responder_ids]


@router.get("/dashboard")
async def get_dashboard_data():
    """Get comprehensive dashboard data for NGO admins"""
    alerts = list(sos_alerts_db.values())
    responders = list(responders_db.values())

    pending_alerts = [a for a in alerts if a["status"] == "pending"]
    active_alerts = [a for a in alerts if a["status"] in ["acknowledged", "responding"]]

    return {
        "alerts": {
            "total": len(alerts),
            "pending": len(pending_alerts),
            "active": len(active_alerts),
            "resolved": len([a for a in alerts if a["status"] == "resolved"]),
            "critical": len([a for a in alerts if a["severity"] == "critical"])
        },
        "responders": {
            "total": len(responders),
            "available": len([r for r in responders if r["available"]]),
            "on_mission": len([r for r in responders if not r["available"]])
        },
        "recent_alerts": sorted(alerts, key=lambda x: x["created_at"], reverse=True)[:10],
        "notifications": notification_service.get_recent_notifications(20)
    }


@router.post("/responders", response_model=ResponderResponse)
async def register_responder(responder: ResponderCreate, user_id: str):
    """Register a new responder"""
    responder_id = str(uuid.uuid4())
    now = datetime.utcnow()

    responder_data = {
        "id": responder_id,
        "user_id": user_id,
        "organization": responder.organization,
        "specialty": responder.specialty,
        "available": True,
        "last_location_lat": None,
        "last_location_lng": None,
        "updated_at": now
    }

    responders_db[responder_id] = responder_data

    return ResponderResponse(**responder_data)


@router.get("/responders", response_model=list[ResponderResponse])
async def get_responders(
    available_only: bool = False,
    specialty: Optional[str] = None
):
    """Get all responders with optional filtering"""
    responders = list(responders_db.values())

    if available_only:
        responders = [r for r in responders if r["available"]]

    if specialty:
        responders = [r for r in responders if r["specialty"] == specialty]

    return [ResponderResponse(**r) for r in responders]


@router.patch("/responders/{responder_id}/location")
async def update_responder_location(responder_id: str, update: ResponderLocationUpdate):
    """Update responder's current location"""
    if responder_id not in responders_db:
        raise HTTPException(status_code=404, detail="Responder not found")

    responder = responders_db[responder_id]
    responder["last_location_lat"] = update.latitude
    responder["last_location_lng"] = update.longitude
    responder["updated_at"] = datetime.utcnow()

    if update.available is not None:
        responder["available"] = update.available

    return {"message": "Location updated", "responder_id": responder_id}


@router.post("/assign")
async def assign_responder(request: AssignResponderRequest):
    """Assign a responder to an SOS alert"""
    if request.sos_alert_id not in sos_alerts_db:
        raise HTTPException(status_code=404, detail="SOS alert not found")

    if request.responder_id not in responders_db:
        raise HTTPException(status_code=404, detail="Responder not found")

    # Update alert status
    sos_alerts_db[request.sos_alert_id]["status"] = "responding"

    # Mark responder as unavailable
    responders_db[request.responder_id]["available"] = False

    # Track assignment
    if request.sos_alert_id not in assignments_db:
        assignments_db[request.sos_alert_id] = []
    assignments_db[request.sos_alert_id].append(request.responder_id)

    # Send notifications
    responder = responders_db[request.responder_id]
    await notification_service.notify_responder_assigned(
        request.sos_alert_id,
        request.responder_id,
        responder.get("organization", "Responder")
    )

    return {
        "message": "Responder assigned",
        "sos_alert_id": request.sos_alert_id,
        "responder_id": request.responder_id
    }


@router.get("/alerts/nearby")
async def get_nearby_alerts(
    latitude: float,
    longitude: float,
    radius_km: float = 50
):
    """Get alerts within a radius of a location"""
    from math import radians, sin, cos, sqrt, atan2

    def haversine(lat1, lon1, lat2, lon2):
        R = 6371  # Earth's radius in km
        dlat = radians(lat2 - lat1)
        dlon = radians(lon2 - lon1)
        a = sin(dlat/2)**2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon/2)**2
        c = 2 * atan2(sqrt(a), sqrt(1-a))
        return R * c

    nearby = []
    for alert in sos_alerts_db.values():
        distance = haversine(
            latitude, longitude,
            alert["latitude"], alert["longitude"]
        )
        if distance <= radius_km:
            alert_with_distance = {**alert, "distance_km": round(distance, 2)}
            nearby.append(alert_with_distance)

    nearby.sort(key=lambda x: x["distance_km"])

    return nearby


@router.get("/analytics")
async def get_analytics(days: int = 7):
    """Get analytics data for the dashboard"""
    alerts = list(sos_alerts_db.values())

    # Group by severity
    by_severity = {}
    for severity in ["low", "medium", "high", "critical"]:
        by_severity[severity] = len([a for a in alerts if a["severity"] == severity])

    # Group by status
    by_status = {}
    for status in ["pending", "acknowledged", "responding", "resolved"]:
        by_status[status] = len([a for a in alerts if a["status"] == status])

    return {
        "total_alerts": len(alerts),
        "by_severity": by_severity,
        "by_status": by_status,
        "response_metrics": {
            "avg_response_time_minutes": 15,  # Placeholder
            "resolution_rate": 0.85 if alerts else 0
        }
    }
