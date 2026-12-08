import json
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from backend.app.config import settings
from backend.app.memory.database import init_db
from backend.app.agent.task_manager import task_manager
from backend.app.schemas.task import TaskExecutionEvent
from backend.app.tools import tool_registry

# Import API Routers
from backend.app.api.agent import router as agent_router
from backend.app.api.tasks import router as tasks_router
from backend.app.api.approvals import router as approvals_router
from backend.app.api.memory import router as memory_router
from backend.app.api.voice import router as voice_router
from backend.app.api.health import router as health_router
from backend.app.api.companion import router as companion_router
from backend.app.api.tools_api import router as tools_router
from backend.app.memory.memory_manager import memory_manager
from backend.app.intelligence.context_manager import context_manager

logging.basicConfig(
    level=settings.LOG_LEVEL,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("buggy.main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing BUGGY system and persistent memory...")
    await init_db()
    recent = await memory_manager.get_recent_conversation(limit=12)
    if recent:
        context_manager.load_history(recent)
        logger.info(f"Loaded {len(recent)} prior conversation messages for companion continuity.")
    logger.info(f"BUGGY Agent online with {len(tool_registry.list_tools())} verified tools.")
    yield
    logger.info("BUGGY Agent shutting down. Safe rest, boss.")

app = FastAPI(
    title=settings.AGENT_FULL_NAME,
    description="Autonomous Personal AI Agent Command Server for Windows",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(agent_router, prefix="/api")
app.include_router(tasks_router, prefix="/api")
app.include_router(approvals_router, prefix="/api")
app.include_router(memory_router, prefix="/api")
app.include_router(voice_router, prefix="/api")
app.include_router(health_router, prefix="/api")
app.include_router(companion_router, prefix="/api")
app.include_router(tools_router, prefix="/api")

# WebSocket connection manager for live task timeline streaming
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, data: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_text(json.dumps(data))
            except Exception:
                self.disconnect(connection)

ws_manager = ConnectionManager()

# Hook task manager events to broadcast over WebSocket
def event_broadcast_listener(event: TaskExecutionEvent):
    payload = {
        "event_type": "task_update",
        "task_id": event.task_id,
        "state": event.state.value,
        "message": event.message,
        "current_step": event.current_step,
        "details": event.details,
        "timestamp": event.timestamp.isoformat()
    }
    asyncio.create_task(ws_manager.broadcast(payload))

task_manager.subscribe_events(event_broadcast_listener)

@app.websocket("/ws/tasks")
async def websocket_task_stream(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            # Keep alive and receive client ping
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)

@app.get("/")
async def root():
    return {
        "agent": settings.AGENT_NAME,
        "full_name": settings.AGENT_FULL_NAME,
        "status": "online",
        "message": f"At your service, {settings.USER_TITLE}."
    }
