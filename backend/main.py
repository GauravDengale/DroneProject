import os
import json
import sqlite3
from datetime import datetime
from typing import Optional, List, Dict, Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "drones.db")

app = FastAPI(
    title="AeroCraft 3D Design & Persistence API",
    description="Lightweight FastAPI microservice for drone configuration persistence with SQLite",
    version="1.0.0"
)

# Enable CORS for frontend Vite dev server (and any local/production origin)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5050",
        "http://127.0.0.1:5050",
    ],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS designs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            components_json TEXT NOT NULL,
            metrics_json TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()

init_db()

class SaveDroneRequest(BaseModel):
    name: str
    components: List[Dict[str, Any]]
    metrics: Optional[Dict[str, Any]] = None

@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "service": "AeroCraft 3D Persistence Service",
        "database": "SQLite (drones.db)",
        "timestamp": datetime.utcnow().isoformat()
    }

@app.get("/api/drone/list")
def list_drones():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, metrics_json, created_at FROM designs ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()

    result = []
    for row in rows:
        metrics = {}
        try:
            metrics = json.loads(row[2])
        except Exception:
            pass
        result.append({
            "id": row[0],
            "name": row[1],
            "metrics": metrics,
            "createdAt": row[3]
        })
    return result

@app.get("/api/drone/{design_id}")
def get_drone(design_id: int):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, components_json, metrics_json, created_at FROM designs WHERE id = ?", (design_id,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Drone design not found")

    return {
        "id": row[0],
        "name": row[1],
        "components": json.loads(row[2]),
        "metrics": json.loads(row[3]) if row[3] else {},
        "createdAt": row[4]
    }

@app.post("/api/drone/save")
def save_drone(payload: SaveDroneRequest):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO designs (name, components_json, metrics_json) VALUES (?, ?, ?)",
        (payload.name, json.dumps(payload.components), json.dumps(payload.metrics or {}))
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()

    return {
        "status": "ok",
        "id": new_id,
        "name": payload.name,
        "message": "Design saved successfully"
    }

@app.delete("/api/drone/{design_id}")
def delete_drone(design_id: int):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM designs WHERE id = ?", (design_id,))
    deleted_count = cursor.rowcount
    conn.commit()
    conn.close()

    if deleted_count == 0:
        raise HTTPException(status_code=404, detail="Design not found")

    return {"status": "ok", "message": f"Design {design_id} deleted successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
