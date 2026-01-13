from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from enum import Enum


class Severity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class AlertStatus(str, Enum):
    PENDING = "pending"
    ACKNOWLEDGED = "acknowledged"
    RESPONDING = "responding"
    RESOLVED = "resolved"


class MessageStatus(str, Enum):
    PENDING = "pending"
    SENT = "sent"
    DELIVERED = "delivered"
    READ = "read"


class SOSAlertCreate(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    message: Optional[str] = None
    severity: Severity = Severity.MEDIUM
    offline_id: Optional[str] = None


class SOSAlertResponse(BaseModel):
    id: str
    user_id: Optional[str]
    latitude: float
    longitude: float
    message: Optional[str]
    severity: str
    status: str
    created_at: datetime
    synced_at: Optional[datetime]
    source: str


class SOSAlertUpdate(BaseModel):
    status: Optional[AlertStatus] = None
    severity: Optional[Severity] = None


class MessageCreate(BaseModel):
    recipient_id: Optional[str] = None
    content: str
    message_type: str = "text"
    offline_id: Optional[str] = None


class MessageResponse(BaseModel):
    id: str
    sender_id: Optional[str]
    recipient_id: Optional[str]
    content: str
    message_type: str
    status: str
    offline_id: Optional[str]
    created_at: datetime
    synced_at: Optional[datetime]


class SMSRequest(BaseModel):
    phone_to: str
    phone_from: Optional[str] = None
    message: str


class SMSResponse(BaseModel):
    id: str
    status: str
    phone_to: str
    message: str
    created_at: datetime


class SMSWebhook(BaseModel):
    sms_id: str
    status: str
    delivered_at: Optional[datetime] = None


class SyncRequest(BaseModel):
    sos_alerts: list[SOSAlertCreate] = []
    messages: list[MessageCreate] = []
    last_sync: Optional[datetime] = None


class SyncResponse(BaseModel):
    synced_sos_alerts: list[SOSAlertResponse] = []
    synced_messages: list[MessageResponse] = []
    new_sos_alerts: list[SOSAlertResponse] = []
    new_messages: list[MessageResponse] = []
    sync_timestamp: datetime


class ResponderCreate(BaseModel):
    organization: str
    specialty: str  # 'medical', 'rescue', 'logistics'


class ResponderResponse(BaseModel):
    id: str
    user_id: str
    organization: str
    specialty: str
    available: bool
    last_location_lat: Optional[float]
    last_location_lng: Optional[float]
    updated_at: datetime


class ResponderLocationUpdate(BaseModel):
    latitude: float
    longitude: float
    available: Optional[bool] = None


class AssignResponderRequest(BaseModel):
    sos_alert_id: str
    responder_id: str
