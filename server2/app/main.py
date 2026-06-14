"""Server 2 entrypoint — FastAPI + Strawberry GraphQL + internal REST + Redis."""
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from strawberry.fastapi import GraphQLRouter

from .database import init_db
from .schema import schema
from .service import record_event
from .redis_listener import listen


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables on startup
    init_db()
    # Start the Redis pub/sub listener as a background task
    task = asyncio.create_task(listen())
    print("[server2] started")
    yield
    task.cancel()


app = FastAPI(title="Navbat.uz — Server 2 (Notifications & Analytics)", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# GraphQL at /graphql (GraphiQL UI enabled)
graphql_app = GraphQLRouter(schema)
app.include_router(graphql_app, prefix="/graphql")


@app.get("/health")
def health():
    return {"ok": True, "service": "server2"}


# ---------- Internal REST (microservice call from Server 1) ----------
class NotifyEvent(BaseModel):
    event: str | None = None
    bookingId: str
    businessId: str | None = None
    userId: str | None = None
    queueNumber: int | None = None
    currentNumber: int | None = None
    type: str = "sms"


@app.post("/internal/notify")
def internal_notify(evt: NotifyEvent):
    """Called by Server 1 over HTTP to trigger a notification."""
    note = record_event(evt.model_dump())
    if note is None:
        return {"ok": False, "reason": "no bookingId"}
    return {"ok": True, "notificationId": note.id, "type": note.type.value}
