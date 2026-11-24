import os
import sys
import json
import subprocess
from flask import Flask, render_template, send_from_directory, request, jsonify, send_file
from flask_socketio import SocketIO, emit
import threading

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__, template_folder=os.path.join(BASE_DIR, "templates"), static_folder=os.path.join(BASE_DIR, "static"))
app.config['SECRET_KEY'] = os.environ.get("SECRET_KEY", "droneforge-secret-bridge-key-2026")
socketio = SocketIO(app, cors_allowed_origins="*")

simulation_process = None

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/flight")
def flight_view():
    return render_template("flight.html")

@app.route("/builder")
def builder_view():
    return render_template("builder.html")

@app.route("/classic")
def classic_view():
    return render_template("classic.html")

@app.route("/landing")
def landing_view():
    return render_template("landing.html")

@app.route("/favicon.ico")
def favicon():
    return ('', 204)

@app.route("/static/<path:path>")
def serve_static(path):
    return send_from_directory(os.path.join(BASE_DIR, "static"), path)

@app.route("/Models/<path:path>")
def serve_models(path):
    return send_from_directory(os.path.join(BASE_DIR, "Models"), path)

# -------------------- Save / Load Config --------------------

@app.route("/api/save-config", methods=["POST"])
def save_config():
    data = request.get_json(silent=True) or {}
    config_path = os.path.join(BASE_DIR, "saved_config.json")
    with open(config_path, "w") as f:
        json.dump(data, f, indent=2)
    return jsonify({"status": "ok"})

@app.route("/api/load-config", methods=["GET"])
def load_config():
    config_path = os.path.join(BASE_DIR, "saved_config.json")
    if os.path.exists(config_path):
        with open(config_path, "r") as f:
            data = json.load(f)
        return jsonify(data)
    return jsonify({})

# -------------------- Flight Log Download --------------------

@app.route("/api/download-log", methods=["GET"])
def download_log():
    log_path = os.path.join(BASE_DIR, "flight_log.csv")
    if not os.path.exists(log_path):
        return jsonify({"error": "No flight log found"}), 404
    return send_file(log_path, as_attachment=True, download_name="flight_log.csv", mimetype="text/csv")

# -------------------- Socket.IO events --------------------

@socketio.on("get_status")
def handle_get_status():
    global simulation_process
    is_running = simulation_process is not None and simulation_process.poll() is None
    emit("simulation_status", {"status": "running" if is_running else "stopped"})

@socketio.on("start_simulation")
def start_simulation():
    global simulation_process

    if simulation_process is None or simulation_process.poll() is not None:
        try:
            script_path = os.path.join(BASE_DIR, "drone_sim_mujoco.py")
            if not os.path.exists(script_path):
                emit("simulation_status", {"status": "error", "message": f"Script not found at {script_path}"})
                return

            simulation_process = subprocess.Popen(
                [sys.executable, script_path],
                cwd=BASE_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1
            )

            def forward_output():
                if simulation_process and simulation_process.stdout:
                    for line in iter(simulation_process.stdout.readline, ''):
                        if line:
                            stripped = line.strip()
                            if stripped.startswith("TELEMETRY:"):
                                try:
                                    payload = json.loads(stripped[len("TELEMETRY:"):])
                                    socketio.emit("telemetry", payload)
                                except Exception:
                                    socketio.emit("simulation_output", {"data": stripped})
                            else:
                                socketio.emit("simulation_output", {"data": stripped})
                    simulation_process.stdout.close()
                socketio.emit("simulation_status", {"status": "stopped"})

            thread = threading.Thread(target=forward_output, daemon=True)
            thread.start()

            emit("simulation_status", {"status": "started"})
        except Exception as e:
            emit("simulation_status", {"status": "error", "message": str(e)})
    else:
        emit("simulation_status", {"status": "already_running"})

@socketio.on("stop_simulation")
def stop_simulation():
    global simulation_process
    if simulation_process and simulation_process.poll() is None:
        simulation_process.terminate()
        simulation_process = None
        emit("simulation_status", {"status": "stopped"})
    else:
        emit("simulation_status", {"status": "stopped"})

@socketio.on("set_waypoints")
def handle_set_waypoints(data):
    try:
        waypoints = data.get("waypoints", []) if isinstance(data, dict) else data
        waypoints_path = os.path.join(BASE_DIR, "waypoints.json")
        with open(waypoints_path, "w") as f:
            json.dump(waypoints, f, indent=2)
        emit("simulation_output", {"data": f"[MISSION] Saved {len(waypoints)} waypoints to waypoints.json"})
    except Exception as e:
        emit("simulation_output", {"data": f"[MISSION] Error saving waypoints: {e}"})

@socketio.on("start_scenario")
def handle_start_scenario(data):
    name = data.get("name", "unknown") if isinstance(data, dict) else str(data)
    emit("simulation_output", {"data": f"[SCENARIO] Started scenario: {name}"})

if __name__ == "__main__":
    socketio.run(app, host="0.0.0.0", debug=False, port=5050, allow_unsafe_werkzeug=True)
