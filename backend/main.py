import os
from contextlib import asynccontextmanager
from datetime import datetime
from uuid import uuid4

from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from database import engine, Base
from websocket_manager import manager

from demo_match import (
    start_demo_service,
    stop_demo_service
)

import models
import auth
import matches
import players
import predictions


# Create database tables
Base.metadata.create_all(bind=engine)


# =========================
# APPLICATION LIFESPAN
# =========================

@asynccontextmanager
async def lifespan(app: FastAPI):

    await start_demo_service()

    try:
        yield
    finally:
        await stop_demo_service()


app = FastAPI(
    title="Krikbuzz Live",
    description="Real-time cricket match centre",
    version="1.0.0",
    lifespan=lifespan
)


# =========================
# CORS CONFIGURATION
# =========================

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

frontend_url = os.getenv("FRONTEND_URL")

if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================
# REGISTER API ROUTERS
# =========================

app.include_router(auth.router)
app.include_router(matches.router)
app.include_router(players.router)
app.include_router(predictions.router)


# =========================
# ROOT ENDPOINT
# =========================

@app.get("/")
async def root():
    return {"message": "Welcome to Krikbuzz Live"}


# =========================
# HEALTH CHECK
# =========================

@app.get("/api/health")
async def health():
    return {"status": "ok"}


# =========================
# WEBSOCKET ENDPOINT
# =========================

@app.websocket("/ws/matches/{match_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    match_id: int
):

    await manager.connect(match_id, websocket)

    try:

        await websocket.send_json({
            "message": "WebSocket connected",
            "match_id": match_id
        })

        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        pass

    finally:
        manager.disconnect(match_id, websocket)


# =========================
# FAN CHAT
# =========================

chat_rooms = {}
chat_history = {}


@app.websocket("/ws/chat/{match_id}")
async def fan_chat(websocket: WebSocket, match_id: int):

    await websocket.accept()

    username = f"Fan-{uuid4().hex[:4]}"

    room = chat_rooms.setdefault(match_id, [])
    history = chat_history.setdefault(match_id, [])

    room.append(websocket)

    try:
        await websocket.send_json({
            "type": "history",
            "messages": history
        })

        while True:
            data = await websocket.receive_json()

            message = str(data.get("message", "")).strip()

            if not message or len(message) > 500:
                continue

            chat = {
                "id": uuid4().hex,
                "username": username,
                "message": message,
                "time": datetime.now().strftime("%H:%M")
            }

            history.append(chat)

            if len(history) > 100:
                history.pop(0)

            for client in room.copy():
                try:
                    await client.send_json({
                        "type": "message",
                        "data": chat
                    })
                except Exception:
                    if client in room:
                        room.remove(client)

    except WebSocketDisconnect:
        pass

    finally:
        if websocket in room:
            room.remove(websocket)