@echo off
echo ========================================================
echo Launching Complete DroneForge Platform (Hybrid Architecture)
echo 1. FastAPI Persistence Microservice (Port 8000)
echo 2. React + Three.js Frontend (Vite Port 5173)
echo ========================================================
start "DroneForge FastAPI Backend" cmd /k "cd /d %~dp0backend && python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"
start "DroneForge React Frontend" cmd /k "cd /d %~dp0react-frontend && npm run dev"
echo Both servers launched!
echo Open your browser at http://localhost:5173
pause
