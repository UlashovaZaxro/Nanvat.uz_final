"""Background listener on the Redis `notifications` channel.

This is the pub/sub half of the Server1 ↔ Server2 microservice link.
"""
import asyncio
import json
import os

import redis.asyncio as aioredis

from .service import record_event

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379")
CHANNEL = os.getenv("NOTIFICATIONS_CHANNEL", "notifications")


async def listen() -> None:
    client = aioredis.from_url(REDIS_URL, decode_responses=True)
    pubsub = client.pubsub()
    await pubsub.subscribe(CHANNEL)
    print(f"[redis] subscribed to '{CHANNEL}'")

    async for message in pubsub.listen():
        if message.get("type") != "message":
            continue
        try:
            event = json.loads(message["data"])
            print("[redis] event received:", event)
            # record_event touches the DB synchronously; run off the loop.
            await asyncio.to_thread(record_event, event)
        except Exception as e:  # noqa: BLE001
            print("[redis] failed to handle message:", e)
