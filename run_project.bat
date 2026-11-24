@echo off
echo ========================================================
echo Launching Complete DroneForge Platform (Hybrid Architecture)
echo 1. FastAPI Persistence Microservice (Port 8000)
echo 2. Flask MuJoCo Simulation Bridge (Port 5050)
echo 3. React + Three.js Frontend (Vite Port 5173)
echo ========================================================
start "DroneForge FastAPI Backend (Port 8000)" cmd /k "cd /d %~dp0backend && python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"
start "DroneForge Simulation Bridge (Port 5050)" cmd /k "cd /d %~dp0Drone-Simulation-main && python app.py"
start "DroneForge React Frontend (Port 5173)" cmd /k "cd /d %~dp0react-frontend && call npm run dev"
echo All servers launched!
echo Open your browser at http://localhost:5173
pause
