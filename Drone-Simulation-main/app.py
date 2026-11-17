import os
import sys
import subprocess
from flask import Flask, render_template, send_from_directory
from flask_socketio import SocketIO, emit
import threading

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__, template_folder=os.path.join(BASE_DIR, "templates"), static_folder=os.path.join(BASE_DIR, "static"))
app.config['SECRET_KEY'] = "secret"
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

@app.route("/static/<path:path>")
def serve_static(path):
    return send_from_directory(os.path.join(BASE_DIR, "static"), path)

@app.route("/Models/<path:path>")
def serve_models(path):
    return send_from_directory(os.path.join(BASE_DIR, "Models"), path)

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
                            socketio.emit("simulation_output", {"data": line.strip()})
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

if __name__ == "__main__":
    socketio.run(app, host="0.0.0.0", debug=True, port=5050, allow_unsafe_werkzeug=True)

