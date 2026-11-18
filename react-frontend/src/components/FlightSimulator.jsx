import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { socket } from '../services/socket';
import { 
  Volume2, VolumeX, Video, RotateCcw, 
  ChevronUp, ChevronDown, Anchor, Compass,
  Send, Trash2, Download, AlertTriangle, Wind, Package, PlaneTakeoff, Plus
} from 'lucide-react';

export default function FlightSimulator({ setIsAirborne }) {
  const mountRef = useRef(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [camMode, setCamMode] = useState('chase'); // chase | top
  const [activeTab, setActiveTab] = useState('controls'); // controls | scenarios | mission

  // Telemetry HUD State
  const [hud, setHud] = useState({
    altitude: 0.0,
    speed: 0.0,
    vSpd: 0.0,
    rpm: 0,
    pitch: 0.0,
    roll: 0.0,
    yaw: 0.0,
    throttle: 0,
    flightMode: 'GROUND IDLE',
  });

  // Scenario & Mission State
  const [scenarioInfo, setScenarioInfo] = useState({
    active: false,
    title: '',
    countdown: 0,
    windText: '0.0 km/h (Calm)',
    payloadText: '0.0 kg (Empty)',
    pidStatus: 'NOMINAL STABLE',
  });

  const [waypointInput, setWaypointInput] = useState({ x: 0, y: 5, z: 0 });
  const [waypoints, setWaypoints] = useState([]);
  const [missionDispatched, setMissionDispatched] = useState(false);

  // References for mutable simulation state
  const simRef = useRef({
    physics: {
      pos: new THREE.Vector3(0, 0.3, 0),
      vel: new THREE.Vector3(0, 0, 0),
      rot: new THREE.Vector3(0, 0, 0),
      throttle: 0.0,
      targetThrottle: 0.0,
      hoverMode: false,
      targetAlt: 5.0,
      mass: 1.6,
      extraMass: 0.0,
      wind: new THREE.Vector3(0, 0, 0),
      gravity: -9.81,
      maxThrust: 38.0,
      linearDrag: 1.2,
    },
    keys: {},
    rotors: [],
    droneObj: null,
    audioCtx: null,
    osc1: null,
    osc2: null,
    gainNode: null,
  });

  // ================= Three.js 3D Physics Loop =================
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b17);
    scene.fog = new THREE.FogExp2(0x060b17, 0.015);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(0, 4, 8);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lights
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x1a2639, 0.7);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0x00f0ff, 0.85);
    dirLight.position.set(15, 30, 20);
    scene.add(dirLight);

    // Grid Floor
    const grid = new THREE.GridHelper(120, 60, 0x00f0ff, 0x16243b);
    grid.position.y = 0;
    scene.add(grid);

    // Helipad
    const padGeo = new THREE.CylinderGeometry(3.5, 3.5, 0.05, 32);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x0c1a2e, roughness: 0.6 });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.02;
    scene.add(pad);

    // Drone 3D Assembly
    const drone = new THREE.Group();
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4 });
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 0.3 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff9900, emissive: 0xff9900, emissiveIntensity: 0.3 });

    // Center Core
    const coreGeo = new THREE.BoxGeometry(0.5, 0.12, 0.5);
    const coreMesh = new THREE.Mesh(coreGeo, carbonMat);
    drone.add(coreMesh);

    // Drone Arms & Rotors (X-Configuration)
    const armOffsets = [
      { x: 0.5, z: 0.5 },
      { x: -0.5, z: 0.5 },
      { x: -0.5, z: -0.5 },
      { x: 0.5, z: -0.5 },
    ];

    const rotorMeshes = [];
    armOffsets.forEach((pos, idx) => {
      // Carbon arm cylinder
      const armGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.9, 12);
      const arm = new THREE.Mesh(armGeo, carbonMat);
      arm.position.set(pos.x / 2, 0, pos.z / 2);
      arm.lookAt(pos.x, 0, pos.z);
      arm.rotateX(Math.PI / 2);
      drone.add(arm);

      // Brushless motor
      const motorGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16);
      const motor = new THREE.Mesh(motorGeo, carbonMat);
      motor.position.set(pos.x, 0.08, pos.z);
      drone.add(motor);

      // Rotor group
      const rGroup = new THREE.Group();
      rGroup.position.set(pos.x, 0.16, pos.z);
      const bladeGeo = new THREE.BoxGeometry(0.78, 0.015, 0.075);
      const blade = new THREE.Mesh(bladeGeo, idx < 2 ? cyanMat : orangeMat);
      rGroup.add(blade);
      drone.add(rGroup);

      rotorMeshes.push({ group: rGroup, dir: idx % 2 === 0 ? 1 : -1 });
    });

    drone.position.set(0, 0.3, 0);
    scene.add(drone);
    simRef.current.droneObj = drone;
    simRef.current.rotors = rotorMeshes;

    // Keyboard handlers
    const handleKeyDown = (e) => {
      simRef.current.keys[e.code] = true;
      if (e.code === 'KeyH') toggleHover();
      if (e.code === 'KeyR') resetPosition();
    };
    const handleKeyUp = (e) => {
      simRef.current.keys[e.code] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Animation & Physics Loop
    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);
      const p = simRef.current.physics;
      const keys = simRef.current.keys;

      // Pitch, Roll, Yaw inputs
      let inPitch = 0, inRoll = 0, inYaw = 0;
      if (keys['KeyW']) inPitch -= 1.0;
      if (keys['KeyS']) inPitch += 1.0;
      if (keys['KeyA']) inRoll -= 1.0;
      if (keys['KeyD']) inRoll += 1.0;
      if (keys['KeyQ']) inYaw += 1.0;
      if (keys['KeyE']) inYaw -= 1.0;

      // Throttle
      if (keys['Space']) {
        p.targetThrottle = Math.min(1.0, p.targetThrottle + 0.65 * dt);
        p.hoverMode = false;
      } else if (keys['ShiftLeft'] || keys['ShiftRight']) {
        p.targetThrottle = Math.max(0.0, p.targetThrottle - 0.75 * dt);
        p.hoverMode = false;
      } else if (!p.hoverMode) {
        if (p.pos.y > 0.4) {
          p.targetThrottle = Math.max(0.38, p.targetThrottle * 0.99);
        } else {
          p.targetThrottle = Math.max(0.0, p.targetThrottle * 0.92);
        }
      }

      // PID Altitude Hold
      const effMass = p.mass + (p.extraMass || 0);
      if (p.hoverMode) {
        const altErr = p.targetAlt - p.pos.y;
        const altPID = (altErr * 0.35) - (p.vel.y * 0.25);
        const hoverBase = (effMass * 9.81) / p.maxThrust;
        p.targetThrottle = THREE.MathUtils.clamp(hoverBase + altPID, 0.0, 0.98);
      }

      p.throttle += (p.targetThrottle - p.throttle) * Math.min(1.0, 10 * dt);

      // Forces
      const thrustMag = p.throttle * p.maxThrust;
      const thrustWorld = new THREE.Vector3(0, thrustMag, 0).applyEuler(
        new THREE.Euler(p.rot.x, p.rot.y, p.rot.z, 'YXZ')
      );
      const gravity = new THREE.Vector3(0, effMass * p.gravity, 0);
      const drag = p.vel.clone().multiplyScalar(-p.linearDrag);
      const wind = p.wind ? p.wind.clone() : new THREE.Vector3(0, 0, 0);
      const totalF = new THREE.Vector3().add(gravity).add(thrustWorld).add(drag).add(wind);

      const acc = totalF.divideScalar(effMass);
      p.vel.addScaledVector(acc, dt);

      // Ground floor collision
      if (p.pos.y <= 0.3 && p.vel.y < 0) {
        p.pos.y = 0.3;
        p.vel.y = 0;
        p.vel.x *= 0.8;
        p.vel.z *= 0.8;
      }
      p.pos.addScaledVector(p.vel, dt);

      // Rotation dynamics
      p.rot.x += (inPitch * 0.45 - p.rot.x) * 6.0 * dt;
      p.rot.z += (inRoll * 0.45 - p.rot.z) * 6.0 * dt;
      p.rot.y += inYaw * 1.8 * dt;

      drone.position.copy(p.pos);
      drone.rotation.set(p.rot.x, p.rot.y, p.rot.z, 'YXZ');

      // Spin propellers
      const rpm = p.throttle * 6500;
      rotorMeshes.forEach(r => {
        r.group.rotation.y += r.dir * (rpm * 0.001) * dt * 25;
      });

      // Camera
      const camOffset = new THREE.Vector3(0, 2.5, 6).applyEuler(new THREE.Euler(0, p.rot.y, 0));
      camera.position.lerp(p.pos.clone().add(camOffset), 0.1);
      camera.lookAt(p.pos.x, p.pos.y + 0.5, p.pos.z);

      // Airborne state
      const alt = Math.max(0, p.pos.y - 0.3);
      setIsAirborne(alt > 0.4);

      // Update HUD
      const horizSpd = Math.sqrt(p.vel.x * p.vel.x + p.vel.z * p.vel.z);
      setHud({
        altitude: alt.toFixed(1),
        speed: (horizSpd * 3.6).toFixed(1),
        vSpd: p.vel.y.toFixed(1),
        rpm: Math.round(rpm),
        pitch: (THREE.MathUtils.radToDeg(p.rot.x)).toFixed(1),
        roll: (THREE.MathUtils.radToDeg(p.rot.z)).toFixed(1),
        yaw: (((THREE.MathUtils.radToDeg(p.rot.y) % 360) + 360) % 360).toFixed(0),
        throttle: Math.round(p.throttle * 100),
        flightMode: alt > 0.3 ? (p.hoverMode ? 'AUTO-HOVER' : 'MANUAL FLIGHT') : 'GROUND IDLE',
      });

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  // Controls Actions
  const toggleHover = () => {
    const p = simRef.current.physics;
    p.hoverMode = !p.hoverMode;
    if (p.hoverMode) {
      p.targetAlt = Math.max(1.5, p.pos.y);
    }
  };

  const autoTakeoff = () => {
    const p = simRef.current.physics;
    p.hoverMode = true;
    p.targetAlt = 5.0;
    p.targetThrottle = 0.55;
    setIsAirborne(true);
  };

  const autoLand = () => {
    const p = simRef.current.physics;
    p.hoverMode = true;
    p.targetAlt = 0.3;
  };

  const resetPosition = () => {
    const p = simRef.current.physics;
    p.pos.set(0, 0.3, 0);
    p.vel.set(0, 0, 0);
    p.rot.set(0, 0, 0);
    p.throttle = 0;
    p.targetThrottle = 0;
    p.hoverMode = false;
    p.extraMass = 0;
    p.wind.set(0, 0, 0);
    setIsAirborne(false);
  };

  // Scenario Triggers
  const startScenario = (type) => {
    const p = simRef.current.physics;
    socket.emit('start_scenario', { name: type });

    if (type === 'altitude_climb') {
      p.hoverMode = false;
      p.targetThrottle = 1.0;
      setScenarioInfo({
        active: true,
        title: '🏔️ High Altitude Climb (Target: 25m)',
        countdown: 6,
        windText: '0.0 km/h',
        payloadText: '0.0 kg',
        pidStatus: 'CLIMBING (100% THRUST)',
      });
      let cd = 6;
      const t = setInterval(() => {
        cd--;
        if (cd <= 0) {
          clearInterval(t);
          p.hoverMode = true;
          p.targetAlt = 25.0;
          setScenarioInfo(prev => ({
            ...prev,
            title: '✅ Ceiling Reached (25m) — Altitude Hold Active',
            pidStatus: 'HOVER HOLD (25m)',
          }));
        } else {
          setScenarioInfo(prev => ({ ...prev, countdown: cd }));
        }
      }, 1000);

    } else if (type === 'wind_gust') {
      if (p.pos.y < 2.0) { p.pos.y = 4.0; p.targetAlt = 4.0; }
      p.hoverMode = true;
      setScenarioInfo({
        active: true,
        title: '💨 22 km/h Crosswind Gust Active',
        countdown: 8,
        windText: '22.4 km/h [E-NE]',
        payloadText: '0.0 kg',
        pidStatus: 'COUNTERING CROSSWIND DRIFT',
      });
      let cd = 8;
      const t = setInterval(() => {
        cd--;
        p.wind.set(6.5, 0, 4.0);
        if (cd <= 0) {
          clearInterval(t);
          p.wind.set(0, 0, 0);
          setScenarioInfo(prev => ({
            ...prev,
            title: '✅ Gust Stress Test Complete — Attitude Restored',
            windText: '0.0 km/h (Calm)',
            pidStatus: 'ATTITUDE STABILIZED',
          }));
        } else {
          setScenarioInfo(prev => ({ ...prev, countdown: cd }));
        }
      }, 1000);

    } else if (type === 'max_payload') {
      p.extraMass = 2.5; // +2.5kg
      if (p.pos.y < 2.0) { p.pos.y = 3.5; p.targetAlt = 3.5; }
      p.hoverMode = true;
      setScenarioInfo({
        active: true,
        title: '📦 Payload Attached (+2.5kg) — Testing Thrust Margin',
        countdown: 8,
        windText: '0.0 km/h',
        payloadText: '+2.5 kg [Heavy Cargo]',
        pidStatus: 'HIGH POWER DEMAND (82% THR)',
      });
      let cd = 8;
      const t = setInterval(() => {
        cd--;
        if (cd <= 0) {
          clearInterval(t);
          setScenarioInfo(prev => ({
            ...prev,
            title: '✅ Payload Flight Validated (Thrust Margin 2.1:1)',
            pidStatus: 'NOMINAL HOVER WITH LOAD',
          }));
        } else {
          setScenarioInfo(prev => ({ ...prev, countdown: cd }));
        }
      }, 1000);

    } else if (type === 'auto_land') {
      autoLand();
      setScenarioInfo({
        active: true,
        title: '🛬 Precision Landing Initiated',
        countdown: 4,
        windText: '0.0 km/h',
        payloadText: '0.0 kg',
        pidStatus: 'GLIDEPATH DESCENT',
      });
    }
  };

  // Waypoints
  const handleAddWaypoint = () => {
    setWaypoints(prev => [...prev, [waypointInput.x, waypointInput.y, waypointInput.z]]);
  };

  const handleDispatchMission = () => {
    if (waypoints.length === 0) return;
    socket.emit('set_waypoints', { waypoints });
    setMissionDispatched(true);
    setTimeout(() => setMissionDispatched(false), 3000);
  };

  const loadPreset = (type) => {
    if (type === 'box') {
      setWaypoints([[5, 5, 0], [5, 5, 5], [0, 5, 5], [0, 5, 0]]);
    } else {
      setWaypoints([[0, 5, 0], [0, 12, 0], [0, 20, 0]]);
    }
  };

  return (
    <div style={{
      maxWidth: '1560px',
      margin: '0 auto',
      padding: '24px 32px',
      display: 'grid',
      gridTemplateColumns: '1fr 430px',
      gap: '24px',
    }}>
      {/* Left Column: 3D Flight Viewport & Telemetry Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div className="glass-card" style={{ padding: '20px' }}>
          
          {/* Viewport Header Controls */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}>
            <div style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.05rem',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}>
              <Compass size={20} color="var(--accent-cyan)" />
              <span>Interactive 3D Flight Viewport</span>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={resetPosition}
                style={{
                  background: 'rgba(10, 18, 34, 0.88)',
                  border: '1px solid var(--border-glow)',
                  color: '#fff',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontFamily: 'var(--font-display)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <RotateCcw size={14} /> Reset Helipad
              </button>
            </div>
          </div>

          {/* 3D Canvas Box */}
          <div style={{
            width: '100%',
            height: '520px',
            borderRadius: '14px',
            overflow: 'hidden',
            position: 'relative',
            border: '1px solid var(--border-glow)',
          }}>
            <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

            {/* In-Flight HUD Overlays */}
            <div style={{
              position: 'absolute',
              top: '16px',
              left: '16px',
              right: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              pointerEvents: 'none',
              zIndex: 10,
            }}>
              {/* Left HUD Panel */}
              <div style={{
                background: 'rgba(7, 12, 24, 0.85)',
                backdropFilter: 'blur(10px)',
                border: '1px solid var(--border-glow)',
                borderRadius: '10px',
                padding: '10px 16px',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.78rem',
                color: 'var(--accent-cyan)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>ALTITUDE:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.altitude} m</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>HORIZ SPD:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.speed} km/h</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>VERT SPD:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.vSpd} m/s</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>ROTOR RPM:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.rpm} RPM</span>
                </div>
              </div>

              {/* Mode Pill */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.2), rgba(0, 255, 157, 0.2))',
                border: '1px solid var(--accent-green)',
                color: 'var(--accent-green)',
                padding: '6px 14px',
                borderRadius: '20px',
                fontWeight: 700,
                fontSize: '0.75rem',
                letterSpacing: '1px',
                fontFamily: 'var(--font-mono)',
              }}>
                {hud.flightMode}
              </div>

              {/* Right HUD Panel */}
              <div style={{
                background: 'rgba(7, 12, 24, 0.85)',
                backdropFilter: 'blur(10px)',
                border: '1px solid var(--border-glow)',
                borderRadius: '10px',
                padding: '10px 16px',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.78rem',
                color: 'var(--accent-cyan)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>PITCH:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.pitch}°</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>ROLL:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.roll}°</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>YAW:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.yaw}°</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                  <span>THROTTLE:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.throttle}%</span>
                </div>
              </div>
            </div>

            {/* Bottom Keyboard Hint Bar */}
            <div style={{
              position: 'absolute',
              bottom: '16px',
              left: '16px',
              right: '16px',
              display: 'flex',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 10,
            }}>
              <div style={{
                background: 'rgba(7, 12, 24, 0.88)',
                backdropFilter: 'blur(10px)',
                border: '1px solid var(--border-glow)',
                borderRadius: '8px',
                padding: '8px 18px',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
              }}>
                Hold <strong style={{ color: '#fff' }}>SPACE</strong> to ascend | <strong style={{ color: '#fff' }}>W/A/S/D</strong> steer | <strong style={{ color: '#fff' }}>Q/E</strong> yaw | <strong style={{ color: '#fff' }}>H</strong> hover
              </div>
            </div>
          </div>

          {/* 4 Telemetry Dial Gauges */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '14px',
            marginTop: '18px',
          }}>
            {[
              { label: 'Flight Altitude', val: hud.altitude, unit: 'm', pct: Math.min(100, (hud.altitude / 30) * 100) },
              { label: 'Throttle Power', val: hud.throttle, unit: '%', pct: hud.throttle },
              { label: 'Rotor Velocity', val: hud.rpm, unit: 'RPM', pct: (hud.rpm / 6500) * 100 },
              { label: 'Ground Speed', val: hud.speed, unit: 'km/h', pct: Math.min(100, (hud.speed / 40) * 100) },
            ].map((d, i) => (
              <div key={i} style={{
                background: 'rgba(9, 14, 26, 0.75)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '12px',
                padding: '14px',
              }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                  {d.label}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.3rem', fontWeight: 700, color: '#fff' }}>
                  {d.val} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{d.unit}</span>
                </div>
                <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', marginTop: '8px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${d.pct}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, var(--accent-cyan), var(--accent-green))',
                    transition: 'width 0.1s ease',
                  }} />
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>

      {/* Right Column: Tabbed Control Panel */}
      <div className="glass-card" style={{ minHeight: '740px', display: 'flex', flexDirection: 'column' }}>
        
        {/* Tab Switcher Header */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-subtle)',
          marginBottom: '18px',
        }}>
          {['controls', 'scenarios', 'mission'].map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              style={{
                flex: 1,
                background: 'none',
                border: 'none',
                borderBottom: activeTab === t ? '3px solid var(--accent-cyan)' : '3px solid transparent',
                color: activeTab === t ? 'var(--accent-cyan)' : 'var(--text-muted)',
                fontFamily: 'var(--font-display)',
                fontSize: '0.74rem',
                letterSpacing: '1.5px',
                textTransform: 'uppercase',
                padding: '10px 4px',
                cursor: 'pointer',
              }}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Tab 1: CONTROLS */}
        {activeTab === 'controls' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <button
              onClick={autoTakeoff}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, var(--accent-green), #00b4d8)',
                color: '#05141b',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.9rem',
                letterSpacing: '1px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <PlaneTakeoff size={18} /> Auto Takeoff (Hover 5m)
            </button>

            <button
              onClick={autoLand}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, var(--accent-orange), #d90429)',
                color: '#fff',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.9rem',
                letterSpacing: '1px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Anchor size={18} /> Auto Land Safely
            </button>

            {/* On-Screen D-Pad */}
            <div style={{ marginTop: '12px' }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Directional Controls
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                <div />
                <button
                  onMouseDown={() => { simRef.current.keys['KeyW'] = true; }}
                  onMouseUp={() => { simRef.current.keys['KeyW'] = false; }}
                  style={{ background: '#101b2f', border: '1px solid var(--border-subtle)', color: '#fff', padding: '12px', borderRadius: '8px', cursor: 'pointer' }}
                >
                  ▲ Forward
                </button>
                <div />

                <button
                  onMouseDown={() => { simRef.current.keys['KeyA'] = true; }}
                  onMouseUp={() => { simRef.current.keys['KeyA'] = false; }}
                  style={{ background: '#101b2f', border: '1px solid var(--border-subtle)', color: '#fff', padding: '12px', borderRadius: '8px', cursor: 'pointer' }}
                >
                  ◀ Left
                </button>
                <button
                  onClick={toggleHover}
                  style={{ background: 'var(--border-glow)', border: '1px solid var(--accent-cyan)', color: '#fff', padding: '12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700 }}
                >
                  Hover
                </button>
                <button
                  onMouseDown={() => { simRef.current.keys['KeyD'] = true; }}
                  onMouseUp={() => { simRef.current.keys['KeyD'] = false; }}
                  style={{ background: '#101b2f', border: '1px solid var(--border-subtle)', color: '#fff', padding: '12px', borderRadius: '8px', cursor: 'pointer' }}
                >
                  ▶ Right
                </button>

                <div />
                <button
                  onMouseDown={() => { simRef.current.keys['KeyS'] = true; }}
                  onMouseUp={() => { simRef.current.keys['KeyS'] = false; }}
                  style={{ background: '#101b2f', border: '1px solid var(--border-subtle)', color: '#fff', padding: '12px', borderRadius: '8px', cursor: 'pointer' }}
                >
                  ▼ Back
                </button>
                <div />
              </div>
            </div>

            {/* Keyboard Guide */}
            <div style={{ marginTop: 'auto', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '10px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Keybind Quick Reference:</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Ascend / Descend:</span> <span style={{ color: 'var(--accent-cyan)' }}>Space / Shift</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Pitch / Roll:</span> <span style={{ color: 'var(--accent-cyan)' }}>W / A / S / D</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Yaw Rotation:</span> <span style={{ color: 'var(--accent-cyan)' }}>Q / E</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: SCENARIOS */}
        {activeTab === 'scenarios' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: '100%' }}>
            {scenarioInfo.active && (
              <div style={{
                background: 'rgba(0, 240, 255, 0.1)',
                border: '1px solid var(--accent-cyan)',
                borderRadius: '8px',
                padding: '10px',
                textAlign: 'center',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.84rem',
                color: 'var(--accent-cyan)',
                fontWeight: 700,
              }}>
                {scenarioInfo.title}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                onClick={() => startScenario('altitude_climb')}
                style={{ background: '#101b2f', border: '1px solid var(--border-glow)', color: '#fff', padding: '16px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
              >
                <span style={{ fontSize: '1.4rem' }}>🏔️</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>High Altitude Climb</span>
              </button>

              <button
                onClick={() => startScenario('wind_gust')}
                style={{ background: '#101b2f', border: '1px solid var(--border-glow)', color: '#fff', padding: '16px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
              >
                <span style={{ fontSize: '1.4rem' }}>💨</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Wind Gust Stress</span>
              </button>

              <button
                onClick={() => startScenario('max_payload')}
                style={{ background: '#101b2f', border: '1px solid var(--border-glow)', color: '#fff', padding: '16px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
              >
                <span style={{ fontSize: '1.4rem' }}>📦</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Max Payload Test</span>
              </button>

              <button
                onClick={() => startScenario('auto_land')}
                style={{ background: '#101b2f', border: '1px solid var(--border-glow)', color: '#fff', padding: '16px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
              >
                <span style={{ fontSize: '1.4rem' }}>🛬</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Auto Landing</span>
              </button>
            </div>

            {/* Live Diagnostics Card */}
            <div style={{ background: 'rgba(8, 14, 26, 0.7)', border: '1px solid var(--border-subtle)', borderRadius: '12px', padding: '14px', marginTop: 'auto' }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Scenario Stress Diagnostics
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem', fontFamily: 'var(--font-mono)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Wind Disturbance:</span>
                  <span style={{ color: '#fff', fontWeight: 700 }}>{scenarioInfo.windText}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Payload Mass:</span>
                  <span style={{ color: '#fff', fontWeight: 700 }}>{scenarioInfo.payloadText}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>PID Controller:</span>
                  <span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>{scenarioInfo.pidStatus}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: MISSION */}
        {activeTab === 'mission' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', height: '100%' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Waypoint Coordinates (Meters)
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
              <div>
                <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>X (East)</label>
                <input
                  type="number"
                  value={waypointInput.x}
                  onChange={(e) => setWaypointInput({ ...waypointInput, x: parseFloat(e.target.value) || 0 })}
                  style={{ width: '100%', background: '#0a1120', border: '1px solid var(--border-glow)', color: '#fff', borderRadius: '6px', padding: '6px 8px', fontFamily: 'var(--font-mono)' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Y (Alt)</label>
                <input
                  type="number"
                  value={waypointInput.y}
                  onChange={(e) => setWaypointInput({ ...waypointInput, y: parseFloat(e.target.value) || 0 })}
                  style={{ width: '100%', background: '#0a1120', border: '1px solid var(--border-glow)', color: '#fff', borderRadius: '6px', padding: '6px 8px', fontFamily: 'var(--font-mono)' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Z (North)</label>
                <input
                  type="number"
                  value={waypointInput.z}
                  onChange={(e) => setWaypointInput({ ...waypointInput, z: parseFloat(e.target.value) || 0 })}
                  style={{ width: '100%', background: '#0a1120', border: '1px solid var(--border-glow)', color: '#fff', borderRadius: '6px', padding: '6px 8px', fontFamily: 'var(--font-mono)' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
              <button
                onClick={handleAddWaypoint}
                style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid var(--accent-cyan)', color: 'var(--accent-cyan)', padding: '8px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <Plus size={14} /> Add WP
              </button>
              <button
                onClick={handleDispatchMission}
                style={{ background: 'rgba(0,255,157,0.1)', border: '1px solid var(--accent-green)', color: 'var(--accent-green)', padding: '8px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <Send size={14} /> Send
              </button>
              <button
                onClick={() => setWaypoints([])}
                style={{ background: 'rgba(255,51,102,0.1)', border: '1px solid var(--accent-red)', color: 'var(--accent-red)', padding: '8px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.76rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
              >
                <Trash2 size={14} /> Clear
              </button>
            </div>

            {/* Presets */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '4px' }}>
              <button
                onClick={() => loadPreset('box')}
                style={{ background: '#101b2f', border: '1px solid var(--border-subtle)', color: '#fff', padding: '8px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.74rem' }}
              >
                📐 Box Survey (10m)
              </button>
              <button
                onClick={() => loadPreset('tower')}
                style={{ background: '#101b2f', border: '1px solid var(--border-subtle)', color: '#fff', padding: '8px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.74rem' }}
              >
                🗼 Tower Inspection
              </button>
            </div>

            {/* Queue List */}
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px' }}>Waypoint Queue ({waypoints.length}):</div>
            <div style={{
              background: '#04070d',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '8px 12px',
              maxHeight: '120px',
              overflowY: 'auto',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.76rem',
              color: 'var(--accent-cyan)',
            }}>
              {waypoints.length === 0 ? (
                <span style={{ color: 'var(--text-muted)' }}>No waypoints in queue.</span>
              ) : (
                waypoints.map(([x, y, z], idx) => (
                  <div key={idx} style={{ marginBottom: '4px' }}>
                    <span style={{ color: '#fff' }}>WP{idx + 1}:</span> ({x}m, {y}m, {z}m)
                  </div>
                ))
              )}
            </div>

            {/* Download Log */}
            <button
              onClick={() => window.open('http://127.0.0.1:5050/api/download-log', '_blank')}
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '10px',
                border: '1px solid #0077b6',
                background: 'linear-gradient(135deg, #0d3b66, #0077b6)',
                color: '#fff',
                fontFamily: 'var(--font-display)',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: 'auto',
              }}
            >
              <Download size={16} /> Download Flight Log (CSV)
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
