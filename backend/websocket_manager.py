
import logging

from fastapi import WebSocket

logger = logging.getLogger("uvicorn.error")


class ConnectionManager:

    def __init__(self):
        self.active_connections = {}

    # Connect WebSocket client
    async def connect(self, match_id: int, websocket: WebSocket):

        await websocket.accept()

        if match_id not in self.active_connections:
            self.active_connections[match_id] = []

        if websocket not in self.active_connections[match_id]:
            self.active_connections[match_id].append(websocket)

        logger.info(
            f"WebSocket connected | Match {match_id} | "
            f"Clients: {len(self.active_connections[match_id])}"
        )

    # Disconnect WebSocket client
    def disconnect(self, match_id: int, websocket: WebSocket):

        connections = self.active_connections.get(match_id, [])

        if websocket in connections:
            connections.remove(websocket)

        if not connections:
            self.active_connections.pop(match_id, None)

        logger.info(
            f"WebSocket disconnected | Match {match_id}"
        )

    # Broadcast live match updates
    async def broadcast(self, match_id: int, data: dict):

        connections = self.active_connections.get(match_id, [])

        logger.info(
            f"Broadcast | Match {match_id} | "
            f"Event: {data.get('type')} | "
            f"Clients: {len(connections)}"
        )

        for connection in connections.copy():

            try:
                await connection.send_json(data)

            except Exception as error:

                logger.warning(
                    f"WebSocket broadcast failed: {error}"
                )

                self.disconnect(match_id, connection)

    # Get active connection count
    def get_connection_count(self, match_id: int):

        return len(
            self.active_connections.get(match_id, [])
        )


manager = ConnectionManager()
