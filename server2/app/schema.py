"""Strawberry GraphQL schema for Server 2."""
from datetime import datetime, date as date_type
from typing import List, Optional

import strawberry

from .database import SessionLocal
from .models import Notification as NotificationModel, Analytics as AnalyticsModel
from .service import send_notification


# ---------- GraphQL types ----------
@strawberry.type
class Notification:
    id: str
    bookingId: str
    type: str
    status: str
    sentAt: Optional[datetime]


@strawberry.type
class Analytics:
    id: str
    businessId: str
    date: date_type
    totalClients: int
    avgWaitMin: float


def _to_notification(m: NotificationModel) -> Notification:
    return Notification(
        id=m.id,
        bookingId=m.bookingId,
        type=m.type.value if hasattr(m.type, "value") else str(m.type),
        status=m.status,
        sentAt=m.sentAt,
    )


def _to_analytics(m: AnalyticsModel) -> Analytics:
    return Analytics(
        id=m.id,
        businessId=m.businessId,
        date=m.date,
        totalClients=m.totalClients,
        avgWaitMin=m.avgWaitMin,
    )


# ---------- Query ----------
@strawberry.type
class Query:
    @strawberry.field
    def analytics(self, businessId: str, date: Optional[str] = None) -> Optional[Analytics]:
        """Analytics for a business on a given date (default: latest)."""
        db = SessionLocal()
        try:
            q = db.query(AnalyticsModel).filter(AnalyticsModel.businessId == businessId)
            if date:
                target = datetime.strptime(date, "%Y-%m-%d").date()
                q = q.filter(AnalyticsModel.date == target)
            row = q.order_by(AnalyticsModel.date.desc()).first()
            return _to_analytics(row) if row else None
        finally:
            db.close()

    @strawberry.field
    def notifications(self, bookingId: str) -> List[Notification]:
        """All notifications recorded for a booking."""
        db = SessionLocal()
        try:
            rows = (
                db.query(NotificationModel)
                .filter(NotificationModel.bookingId == bookingId)
                .order_by(NotificationModel.sentAt.desc())
                .all()
            )
            return [_to_notification(r) for r in rows]
        finally:
            db.close()


# ---------- Mutation ----------
@strawberry.type
class Mutation:
    @strawberry.mutation
    def send_notification(self, bookingId: str, type: str = "sms") -> Notification:
        """Mock SMS/push send: logs + stores a Notification record."""
        m = send_notification(bookingId, type)
        return _to_notification(m)


schema = strawberry.Schema(query=Query, mutation=Mutation)
