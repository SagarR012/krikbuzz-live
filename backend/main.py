
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from database import engine, Base
from websocket_manager import manager

import models
import auth
import matches
import players

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Krikbuzz Live",
    description="Real-time cricket match centre",
    version="1.0.0"
)


# =========================
# CORS CONFIGURATION
# =========================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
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
