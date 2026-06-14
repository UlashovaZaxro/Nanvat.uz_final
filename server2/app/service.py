"""Business logic shared by GraphQL, internal REST, and the Redis listener."""
from datetime import date

from sqlalchemy import func

from .database import SessionLocal
from .models import Notification, NotificationType, Analytics


def send_notification(booking_id: str, ntype: str) -> Notification:
    """Mock SMS/push send: log it and store a record (microservice action)."""
    db = SessionLocal()
    try:
        type_enum = NotificationType(ntype) if ntype in ("sms", "push") else NotificationType.sms
        # --- Mock provider call ---
        print(f"[notify] Sending {type_enum.value.upper()} for booking {booking_id} … OK (mock)")

        note = Notification(bookingId=booking_id, type=type_enum, status="sent")
        db.add(note)

        # Roll up a tiny bit of analytics so the dashboard has data.
        _bump_analytics(db, booking_id)

        db.commit()
        db.refresh(note)
        return note
    finally:
        db.close()


def _bump_analytics(db, booking_id: str) -> None:
    """Increment today's client count for the business tied to this event.

    Server2 does not store bookings, so when Server1 sends an event it includes
    businessId. For events arriving without it we just skip analytics.
    """
    # businessId may be attached on the global last-event; handled in handle_event.
    pass


def record_event(event: dict) -> Notification | None:
    """Handle an event coming from Server 1 (HTTP or Redis pub/sub)."""
    booking_id = event.get("bookingId")
    business_id = event.get("businessId")
    ntype = event.get("type", "sms")
    if not booking_id:
        print("[notify] event without bookingId, ignored:", event)
        return None

    note = send_notification(booking_id, ntype)

    if business_id:
        _increment_analytics(business_id)
    return note


def _increment_analytics(business_id: str) -> None:
    db = SessionLocal()
    try:
        today = date.today()
        row = (
            db.query(Analytics)
            .filter(Analytics.businessId == business_id, Analytics.date == today)
            .first()
        )
        if row is None:
            row = Analytics(
                businessId=business_id,
                date=today,
                totalClients=1,
                avgWaitMin=15.0,  # mock average wait
            )
            db.add(row)
        else:
            row.totalClients += 1
        db.commit()
    finally:
        db.close()
