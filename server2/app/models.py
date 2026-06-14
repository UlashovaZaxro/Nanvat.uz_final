"""SQLAlchemy models for PostgreSQL #2 (navbat_notify)."""
import enum
import uuid
from datetime import datetime, date

from sqlalchemy import Column, String, Integer, DateTime, Date, Enum, Float

from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class NotificationType(str, enum.Enum):
    sms = "sms"
    push = "push"


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, default=_uuid)
    bookingId = Column("booking_id", String, nullable=False, index=True)
    type = Column(Enum(NotificationType), nullable=False, default=NotificationType.sms)
    status = Column(String, nullable=False, default="sent")
    sentAt = Column("sent_at", DateTime, default=datetime.utcnow)


class Analytics(Base):
    __tablename__ = "analytics"

    id = Column(String, primary_key=True, default=_uuid)
    businessId = Column("business_id", String, nullable=False, index=True)
    date = Column(Date, nullable=False, default=date.today)
    totalClients = Column("total_clients", Integer, nullable=False, default=0)
    avgWaitMin = Column("avg_wait_min", Float, nullable=False, default=0.0)
