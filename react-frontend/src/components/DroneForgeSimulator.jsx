import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { socket } from '../services/socket';
import { SIMULATION_TESTS, COMPONENT_CATALOG } from '../data/droneForgeData';
import { buildDrone3DModel } from '../utils/droneMeshBuilder';
import {
  Volume2,
  VolumeX,
  Video,
  RotateCcw,
  Compass,
  Send,
  Trash2,
  Download,
  AlertTriangle,
  Wind,
  Package,
  PlaneTakeoff,
  Anchor,
  Play,
  Pause,
  Target,
  ArrowUp,
  RotateCw,
  Zap,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  Plus,
  Gamepad2,
  Flag,
  MapPin,
  ClipboardCheck,
} from 'lucide-react';

export default function DroneForgeSimulator({
  installedComponents = [],
  setInstalledComponents,
  onBackToBuilder,
}) {
  const mountRef = useRef(null);

  // Active Right Panel Tab: 'controls' | 'scenarios' | 'mission' | 'benchmarks'
  const [activeTab, setActiveTab] = useState('controls');

  // Media & View controls
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [camMode, setCamMode] = useState('chase'); // 'chase' | 'cockpit' | 'orbit' | 'top'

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

  // Scenario State
  const [scenarioInfo, setScenarioInfo] = useState({
    active: false,
    title: '',
    countdown: 0,
    windText: '0.0 km/h (Calm)',
    payloadText: '0.0 kg (Empty)',
    pidStatus: 'NOMINAL STABLE',
  });

  // Mission State
  const [waypointInput, setWaypointInput] = useState({ x: 0, y: 5, z: 0 });
  const [waypoints, setWaypoints] = useState([
    { x: 0, y: 5, z: 0, label: 'WP1: Initial Hover' },
    { x: 10, y: 8, z: 10, label: 'WP2: Waypoint Alpha' },
    { x: -8, y: 6, z: 15, label: 'WP3: Waypoint Bravo' },
    { x: 0, y: 1.5, z: 0, label: 'WP4: Home Approach' },
  ]);
  const [missionDispatched, setMissionDispatched] = useState(false);

  // Black Book Benchmark Tests State
  const [selectedBenchmarkId, setSelectedBenchmarkId] = useState('test-hover');
  const [benchmarkCategory, setBenchmarkCategory] = useState('All');
  const [isBenchmarkRunning, setIsBenchmarkRunning] = useState(false);
  const [benchmarkProgress, setBenchmarkProgress] = useState(0);
  const [benchmarkStatus, setBenchmarkStatus] = useState('Ready'); // 'Ready' | 'Running' | 'Passed' | 'Failed'
  const scenarioTimerRef = useRef(null);

  // Mutable Simulation State Ref
  const simRef = useRef({
    physics: {
      pos: new THREE.Vector3(0, 0.3, 0),
      vel: new THREE.Vector3(0, 0, 0),
      rot: new THREE.Vector3(0, 0, 0),
      throttle: 0.0,
      targetThrottle: 0.0,
      hoverMode: false,
      targetAlt: 5.0,
      mass: 1.4,
      extraMass: 0.0,
      wind: new THREE.Vector3(0, 0, 0),
      gravity: -9.81,
      maxThrust: 36.0,
      linearDrag: 1.2,
      angularDrag: 3.5,
      isAirborne: false,
    },
    keys: {},
    rotors: [],
    droneObj: null,
    audioCtx: null,
    osc1: null,
    osc2: null,
    gainNode: null,
    scene: null,
    camera: null,
    renderer: null,
    animFrame: null,
    wpMeshes: [],
    wpGroup: null,
  });

  // Physical Hardware Readiness Analysis (Strict First-Principles Validation)
  const frameItem = installedComponents.find((c) => c.category === 'frames');
  const hasFrame = !!frameItem;
  const motorList = installedComponents.filter((c) => c.category === 'motors');
  const numMotors = motorList.length;
  const propList = installedComponents.filter((c) => c.category === 'propellers');
  const numProps = propList.length;
  const batteryItem = installedComponents.find((c) => c.category === 'power');
  const hasBattery = !!batteryItem;
  const fcItem = installedComponents.find((c) => c.category === 'electronics' && (c.id?.startsWith('fc-') || c.name?.toLowerCase().includes('flight controller')));
  const hasFC = !!fcItem;
  const isFlightReady = hasFrame && numMotors >= 4 && numProps >= 4 && hasBattery && hasFC;

  // Audio Synthesizer Controls
  const toggleAudio = () => {
    const s = simRef.current;
    if (!audioEnabled) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(110, ctx.currentTime);
        osc2.frequency.setValueAtTime(220, ctx.currentTime);
        gainNode.gain.setValueAtTime(0.04, ctx.currentTime);

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc1.start();
        osc2.start();

        s.audioCtx = ctx;
        s.osc1 = osc1;
        s.osc2 = osc2;
        s.gainNode = gainNode;
        setAudioEnabled(true);
      } catch (e) {
        console.warn('Audio Init Error:', e);
      }
    } else {
      if (s.osc1) {
        try { s.osc1.stop(); s.osc2.stop(); s.audioCtx.close(); } catch (e) {}
      }
      s.audioCtx = null;
      setAudioEnabled(false);
    }
  };

  // Flight Control Actions
  const toggleHover = () => {
    const p = simRef.current.physics;
    if (!hasBattery) {
      alert("⚠️ Cannot Hover: No Battery Installed (0V Power). Electric motors cannot produce thrust without power.");
      return;
    }
    if (!hasFC) {
      alert("⚠️ Cannot Hover: Auto-Hover requires a Flight Controller (PID Gyro closed loop).");
      return;
    }
    if (numProps < 4 || numMotors < 4) {
      alert("⚠️ Cannot Hover: Multirotor requires 4 Motors and 4 Propellers for balanced flight.");
      return;
    }
    p.hoverMode = !p.hoverMode;
    if (p.hoverMode) {
      p.targetAlt = Math.max(1.5, p.pos.y);
    }
  };

  const autoTakeoff = () => {
    const p = simRef.current.physics;
    if (!hasBattery) {
      alert("⚠️ Cannot Takeoff: No Battery Installed (0V Power). Electric circuit is open.");
      return;
    }
    if (!hasFC) {
      alert("⚠️ Cannot Takeoff: No Flight Controller Installed. PID attitude stabilization is required.");
      return;
    }
    if (numProps < 4 || numMotors < 4) {
      alert("⚠️ Cannot Takeoff: Incomplete propulsion hardware (4 Motors & 4 Propellers required).");
      return;
    }
    p.hoverMode = true;
    p.targetAlt = 5.0;
    p.targetThrottle = 0.55;
  };

  const autoLand = () => {
    const p = simRef.current.physics;
    if (!hasBattery || !hasFC) {
      p.hoverMode = false;
      p.targetThrottle = 0;
      return;
    }
    p.hoverMode = true;
    p.targetAlt = 0.3;
  };

  const actionsRef = useRef({ toggleHover, autoTakeoff, autoLand });
  actionsRef.current = { toggleHover, autoTakeoff, autoLand };

  // Keyboard Event Handlers (Protected from stale closures)
  useEffect(() => {
    const handleKeyDown = (e) => {
      simRef.current.keys[e.code] = true;
      if (e.code === 'KeyH') actionsRef.current.toggleHover();
      if (e.code === 'KeyT') actionsRef.current.autoTakeoff();
      if (e.code === 'KeyL') actionsRef.current.autoLand();
    };
    const handleKeyUp = (e) => {
      simRef.current.keys[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Waypoint 3D Visualization Builder
  const updateWaypointMeshes = (scene, waypointsList, activeIndex = 0) => {
    if (!scene) return;
    if (simRef.current.wpGroup) {
      scene.remove(simRef.current.wpGroup);
      simRef.current.wpGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      simRef.current.wpGroup = null;
      simRef.current.wpMeshes = [];
    }

    if (!waypointsList || waypointsList.length === 0) return;

    const wpGroup = new THREE.Group();
    wpGroup.name = 'WaypointGroup';
    const meshes = [];
    const points = [];
    points.push(new THREE.Vector3(0, 0.3, 0));

    waypointsList.forEach((wp, idx) => {
      const x = Number(wp.x) || 0;
      const y = Number(wp.y) || 2;
      const z = Number(wp.z) || 0;
      points.push(new THREE.Vector3(x, y, z));

      const isCurrent = idx === activeIndex;
      const isCompleted = idx < activeIndex;
      const baseColor = isCompleted ? 0x10b981 : isCurrent ? 0x00f0ff : 0x6366f1;

      // 1. Vertical holographic beacon pole from ground
      const poleH = Math.max(0.1, y);
      const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, poleH, 8);
      const poleMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: 0.35,
      });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(x, poleH / 2, z);
      wpGroup.add(pole);

      // 2. Ground landing ring
      const groundRingGeo = new THREE.RingGeometry(0.6, 0.75, 24);
      const groundRingMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.6,
      });
      const groundRing = new THREE.Mesh(groundRingGeo, groundRingMat);
      groundRing.rotation.x = -Math.PI / 2;
      groundRing.position.set(x, 0.04, z);
      wpGroup.add(groundRing);

      // 3. Floating rotating Torus ring at target altitude
      const torusGeo = new THREE.TorusGeometry(0.8, 0.045, 12, 32);
      const torusMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.6,
        roughness: 0.2,
        metalness: 0.8,
      });
      const torus = new THREE.Mesh(torusGeo, torusMat);
      torus.position.set(x, y, z);
      torus.rotation.x = Math.PI / 2;
      wpGroup.add(torus);

      // 4. Floating glowing octahedron diamond
      const diamondGeo = new THREE.OctahedronGeometry(0.35, 0);
      const diamondMat = new THREE.MeshStandardMaterial({
        color: isCurrent ? 0xffffff : baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.8,
        roughness: 0.1,
        metalness: 0.9,
      });
      const diamond = new THREE.Mesh(diamondGeo, diamondMat);
      diamond.position.set(x, y, z);
      wpGroup.add(diamond);

      meshes.push({
        torus,
        diamond,
        pole,
        groundRing,
        baseY: y,
        idx,
      });
    });

    // 5. Connecting Trajectory Line
    if (points.length > 1) {
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.65,
      });
      const trajectoryLine = new THREE.Line(lineGeo, lineMat);
      wpGroup.add(trajectoryLine);
    }

    scene.add(wpGroup);
    simRef.current.wpGroup = wpGroup;
    simRef.current.wpMeshes = meshes;
  };

  // Update Waypoint 3D Meshes whenever waypoints change
  useEffect(() => {
    if (simRef.current.scene) {
      updateWaypointMeshes(
        simRef.current.scene,
        waypoints,
        simRef.current.mission?.currentIndex || 0
      );
    }
  }, [waypoints]);

  // Three.js 3D Physics & Simulation Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b17);
    scene.fog = new THREE.FogExp2(0x060b17, 0.015);
    simRef.current.scene = scene;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(0, 4, 8);
    simRef.current.camera = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    simRef.current.renderer = renderer;

    // Studio IBL Environment Reflections for PBR Carbon Fiber, Motors & Lens
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.85;

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.75);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.45);
    dirLight.position.set(20, 40, 20);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const cyanPoint = new THREE.PointLight(0x00f0ff, 2.0, 50);
    cyanPoint.position.set(0, 5, 0);
    scene.add(cyanPoint);

    // Grid Floor
    const gridHelper = new THREE.GridHelper(200, 100, 0x00f0ff, 0x112238);
    gridHelper.position.y = 0.0;
    scene.add(gridHelper);

    // Glowing Helipad Landing Zone
    const padGeo = new THREE.CircleGeometry(4, 32);
    const padMat = new THREE.MeshBasicMaterial({
      color: 0x00ff9d,
      wireframe: false,
      transparent: true,
      opacity: 0.85,
    });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.rotation.x = -Math.PI / 2;
    padMesh.position.y = 0.02;
    scene.add(padMesh);

    // Concentric Ring
    const ringGeo = new THREE.RingGeometry(1.6, 2.0, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x001020 });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.03;
    scene.add(ringMesh);

    // Obstacle Pillars in Environment
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const radius = 25 + Math.random() * 35;
      const pillarH = 10 + Math.random() * 20;
      const pillarGeo = new THREE.CylinderGeometry(1.2, 1.2, pillarH, 12);
      const pillarMat = new THREE.MeshStandardMaterial({
        color: 0x0a1224,
        roughness: 0.8,
        metalness: 0.2,
      });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(Math.cos(angle) * radius, pillarH / 2, Math.sin(angle) * radius);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      scene.add(pillar);

      // Warning Beacon on Pillar Top
      const beaconGeo = new THREE.SphereGeometry(0.3, 8, 8);
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3366 });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(Math.cos(angle) * radius, pillarH + 0.3, Math.sin(angle) * radius);
      scene.add(beacon);
    }

    // Build 3D Drone Model from Builder components
    const { droneGroup, propMeshes, propDiscs, strobeMeshes } = buildDrone3DModel(installedComponents);
    simRef.current.rotors = propMeshes;
    simRef.current.propDiscs = propDiscs || [];
    simRef.current.strobes = strobeMeshes || [];

    // Calculate actual physical mass from builder components
    const totalMassGrams = installedComponents.reduce((acc, c) => acc + (c.weight || 0), 0);
    simRef.current.physics.mass = totalMassGrams > 0 ? totalMassGrams / 1000 : 1.2;

    // Calculate actual physical maximum thrust (Newtons) directly from installed motors
    // CRITICAL FIRST-PRINCIPLES LAW:
    // Without a battery (0V power), electric motors cannot draw current (I = 0A, P = 0W).
    // Without propellers, motors spinning bare shafts in air produce 0 aerodynamic thrust.
    const totalMotorThrustGrams = motorList.reduce((acc, m) => acc + (m.thrust || 0), 0);
    const canProduceThrust = hasBattery && numProps > 0 && numMotors > 0;
    simRef.current.physics.maxThrust = canProduceThrust ? (totalMotorThrustGrams / 1000) * 9.81 : 0.0;

    // Calculate dynamic aerodynamic drag from frame geometry
    const frameSizeM = (frameItem?.size ? parseFloat(frameItem.size) : 250) / 1000;
    const refArea = 0.10 * Math.pow(frameSizeM, 2) + 0.012; // frontal m^2
    simRef.current.physics.linearDrag = 0.5 * 1.225 * 1.15 * refArea * 4.5;

    // Motor KV and Battery Voltage for physical RPM calculations
    const motorItem = motorList[0];
    const kv = motorItem?.kv || 1400;
    const nominalVoltage = hasBattery ? (batteryItem?.voltage || 14.8) : 0.0;
    const maxPhysicalRPM = hasBattery ? Math.round(kv * nominalVoltage * 0.85) : 0;

    droneGroup.position.set(0, 0.3, 0);
    scene.add(droneGroup);
    simRef.current.droneObj = droneGroup;

    // Render 3D Waypoint Beacons & Flight Trajectory Path
    updateWaypointMeshes(scene, waypoints, 0);

    // Simulation Clock & Physics Loop
    const clock = new THREE.Clock();
    let lastHudTime = 0;

    const animate = () => {
      simRef.current.animFrame = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const now = clock.getElapsedTime();

      const p = simRef.current.physics;
      const keys = simRef.current.keys;
      const totalMass = p.mass + p.extraMass;

      // Handle Manual Flight Inputs (Enforce physical power prerequisites)
      if (keys['Space']) {
        if (hasBattery && numProps > 0 && numMotors > 0) {
          p.targetThrottle = Math.min(1.0, p.targetThrottle + 0.8 * delta);
          p.hoverMode = false;
        } else {
          p.targetThrottle = 0;
          p.throttle = 0;
        }
      } else if (keys['ShiftLeft'] || keys['ShiftRight']) {
        p.targetThrottle = Math.max(0.0, p.targetThrottle - 0.8 * delta);
        p.hoverMode = false;
      }

      // If no battery or no propulsion, throttle is locked to 0
      if (!hasBattery || numProps === 0 || numMotors === 0) {
        p.throttle = 0;
        p.targetThrottle = 0;
        p.hoverMode = false;
      } else {
        // Smooth throttle response
        p.throttle += (p.targetThrottle - p.throttle) * 6.0 * delta;
      }

      // Auto-Hover Controller (Closed-Loop Equilibrium PID)
      // Strictly disabled if no FC or no battery or incomplete propulsion
      if (p.hoverMode) {
        if (!hasFC || !hasBattery || numProps < 4 || numMotors < 4) {
          p.hoverMode = false;
        } else {
          const altErr = p.targetAlt - p.pos.y;
          const eqThrottle = (totalMass * 9.81) / Math.max(p.maxThrust, 1.0);
          // AirMode minimum idle throttle (8%) while airborne so props keep spinning during descent
          const minIdle = p.pos.y > 0.38 ? 0.08 : 0.0;
          const hoverThrottle = Math.min(Math.max(eqThrottle + altErr * 0.30 - p.vel.y * 0.35, minIdle), 1.0);
          p.targetThrottle = hoverThrottle;
        }
      }

      // Attitude & Steering Controls
      let targetPitch = 0;
      let targetRoll = 0;
      let targetYawRate = 0;

      // Autonomous Waypoint Navigation (Aerodynamic Physics Controller)
      const mission = simRef.current.mission;
      if (mission?.active && mission.waypoints?.length > 0) {
        if (mission.currentIndex < mission.waypoints.length) {
          const wp = mission.waypoints[mission.currentIndex];
          p.hoverMode = true;
          p.targetAlt = wp.y;

          const dx = wp.x - p.pos.x;
          const dz = wp.z - p.pos.z;
          const distHoriz = Math.hypot(dx, dz);
          const distTotal = Math.hypot(distHoriz, wp.y - p.pos.y);

          if (distTotal < 1.4) {
            mission.currentIndex++;
            if (mission.currentIndex >= mission.waypoints.length) {
              mission.active = false;
              setMissionDispatched(false);
              p.targetAlt = 0.3;
              p.hoverMode = true;
            }
          } else {
            // Coordinate frame conversion relative to drone yaw:
            const sinY = Math.sin(p.rot.y);
            const cosY = Math.cos(p.rot.y);
            // World vector (dx, dz) to local drone axes:
            const forwardErr = -(dx * sinY + dz * cosY);
            const rightErr = (dx * cosY - dz * sinY);

            // Compute desired pitch and roll smoothly:
            targetPitch = Math.max(-0.35, Math.min(0.35, -forwardErr * 0.12 - p.vel.z * 0.08));
            targetRoll = Math.max(-0.35, Math.min(0.35, rightErr * 0.12 - p.vel.x * 0.08));

            // Desired yaw to face target waypoint:
            if (distHoriz > 1.0) {
              const targetYaw = Math.atan2(-dx, -dz);
              let yawDiff = targetYaw - p.rot.y;
              while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
              while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
              targetYawRate = Math.max(-1.8, Math.min(1.8, yawDiff * 2.2));
            }
          }
        }
      }

      // Manual Keyboard Overrides:
      if (keys['KeyW']) { targetPitch = -0.35; if (mission) mission.active = false; }
      if (keys['KeyS']) { targetPitch = 0.35; if (mission) mission.active = false; }
      if (keys['KeyA']) { targetRoll = -0.35; if (mission) mission.active = false; }
      if (keys['KeyD']) { targetRoll = 0.35; if (mission) mission.active = false; }
      if (keys['KeyQ']) { targetYawRate = 1.8; }
      if (keys['KeyE']) { targetYawRate = -1.8; }

      // Destabilize attitude if user throttles up without a Flight Controller (lack of Gyro closed-loop PID)
      if (!hasFC && p.throttle > 0.05) {
        targetPitch += (Math.random() - 0.5) * 1.5;
        targetRoll += (Math.random() - 0.5) * 1.5;
        targetYawRate += (Math.random() - 0.5) * 2.0;
      }

      p.rot.x += (targetPitch - p.rot.x) * 4.0 * delta;
      p.rot.z += (targetRoll - p.rot.z) * 4.0 * delta;
      p.rot.y += targetYawRate * delta;

      // Forces & Accelerations
      const thrustMagnitude = p.throttle * p.maxThrust;
      const thrustVector = new THREE.Vector3(0, thrustMagnitude, 0);
      const euler = new THREE.Euler(p.rot.x, p.rot.y, p.rot.z, 'YXZ');
      thrustVector.applyEuler(euler);

      // Total Acceleration
      const accel = new THREE.Vector3();
      accel.copy(thrustVector).divideScalar(totalMass);
      accel.y += p.gravity;
      accel.add(p.wind);

      // Drag
      accel.x -= p.vel.x * p.linearDrag;
      accel.y -= p.vel.y * 0.4;
      accel.z -= p.vel.z * p.linearDrag;

      // Integrate Velocity & Position
      p.vel.addScaledVector(accel, delta);
      p.pos.addScaledVector(p.vel, delta);

      // Ground Collision
      if (p.pos.y < 0.3) {
        p.pos.y = 0.3;
        p.vel.y = Math.max(0, p.vel.y);
        p.vel.x *= 0.8;
        p.vel.z *= 0.8;
        p.rot.x *= 0.85;
        p.rot.z *= 0.85;
      }

      // Update 3D Object
      droneGroup.position.copy(p.pos);
      droneGroup.rotation.set(p.rot.x, p.rot.y, p.rot.z);

      // Spin Rotors based on real Motor KV & Battery Voltage + AirMode Idle + Autorotation Windmill
      const isCurrentlyAirborne = p.pos.y > 0.35;
      const idleThrottle = (hasBattery && hasFC && isCurrentlyAirborne) ? 0.08 : 0.0;
      const effectiveThrottle = Math.max(p.throttle, idleThrottle);
      const poweredRPM = Math.round(effectiveThrottle * maxPhysicalRPM);
      // Aerodynamic windmilling: falling through air spins pitched blades even at 0 throttle
      const windmillRPM = (isCurrentlyAirborne && p.vel.y < -0.3) ? Math.round(Math.abs(p.vel.y) * 240) : 0;
      const rpm = Math.max(poweredRPM, windmillRPM);
      const rotorSpeed = (rpm / 60) * Math.PI * 2 * delta;
      simRef.current.rotors.forEach((rotor, idx) => {
        rotor.rotation.y += (idx % 2 === 0 ? 1 : -1) * rotorSpeed;
      });

      // Dynamic High-RPM Rotor Motion Blur Discs
      const rpmRatio = maxPhysicalRPM > 0 ? Math.min(1, rpm / (maxPhysicalRPM * 0.65)) : 0;
      if (simRef.current.propDiscs) {
        simRef.current.propDiscs.forEach((disc) => {
          if (disc.material) {
            disc.material.opacity = rpmRatio * 0.68;
          }
        });
      }

      // Rear Navigation Strobe Pulse (Real UAV anti-collision flash)
      if (simRef.current.strobes) {
        const strobeOn = (now % 1.2) < 0.16;
        simRef.current.strobes.forEach((led) => {
          if (led.material) {
            led.material.color.setHex(strobeOn ? 0xff2244 : 0x450a0a);
          }
        });
      }

      // Animate 3D Waypoint Beacons & Dynamic Pulsing
      if (simRef.current.wpMeshes && simRef.current.wpMeshes.length > 0) {
        const activeWpIdx = simRef.current.mission?.active ? (simRef.current.mission.currentIndex || 0) : -1;
        simRef.current.wpMeshes.forEach((item) => {
          item.torus.rotation.z += 0.02;
          item.diamond.rotation.y += 0.035;
          item.diamond.position.y = item.baseY + Math.sin(now * 3.5 + item.idx) * 0.12;

          const isCurrent = item.idx === activeWpIdx;
          const isDone = activeWpIdx > -1 && item.idx < activeWpIdx;
          const col = isDone ? 0x10b981 : isCurrent ? 0x00f0ff : 0x6366f1;

          if (item.torus?.material) {
            item.torus.material.color.setHex(col);
            item.torus.material.emissive.setHex(col);
          }
          if (item.diamond?.material) {
            item.diamond.material.color.setHex(isCurrent ? 0xffffff : col);
            item.diamond.material.emissive.setHex(col);
          }
          if (item.groundRing?.material) {
            item.groundRing.material.color.setHex(col);
          }
        });
      }

      // Engine Sound Synth Modulation based on actual Motor RPM harmonics
      if (simRef.current.audioCtx && simRef.current.osc1) {
        if (!hasBattery || rpm <= 10) {
          simRef.current.gainNode.gain.setValueAtTime(0.0, simRef.current.audioCtx.currentTime);
        } else {
          const baseFreq = Math.max(60, 60 + (rpm / 60) * 2.5); // fundamental blade pass frequency
          simRef.current.osc1.frequency.setValueAtTime(baseFreq, simRef.current.audioCtx.currentTime);
          simRef.current.osc2.frequency.setValueAtTime(baseFreq * 2, simRef.current.audioCtx.currentTime);
          simRef.current.gainNode.gain.setValueAtTime(0.02 + p.throttle * 0.08, simRef.current.audioCtx.currentTime);
        }
      }

      // Camera Positioning Modes
      if (camMode === 'chase') {
        const offset = new THREE.Vector3(0, 2.2, 5.5);
        offset.applyEuler(new THREE.Euler(0, p.rot.y, 0));
        camera.position.copy(p.pos).add(offset);
        camera.lookAt(p.pos.x, p.pos.y + 0.4, p.pos.z);
      } else if (camMode === 'cockpit') {
        const fpvOffset = new THREE.Vector3(0, 0.25, 0.35);
        fpvOffset.applyEuler(euler);
        camera.position.copy(p.pos).add(fpvOffset);
        const forward = new THREE.Vector3(0, 0, 10).applyEuler(euler);
        camera.lookAt(camera.position.clone().add(forward));
      } else if (camMode === 'top') {
        camera.position.set(p.pos.x, p.pos.y + 18, p.pos.z);
        camera.lookAt(p.pos);
      } else if (camMode === 'orbit') {
        const orbitRadius = 8;
        const camX = p.pos.x + Math.sin(now * 0.4) * orbitRadius;
        const camZ = p.pos.z + Math.cos(now * 0.4) * orbitRadius;
        camera.position.set(camX, p.pos.y + 3.5, camZ);
        camera.lookAt(p.pos);
      }

      // Throttle HUD State updates to 10Hz
      if (now - lastHudTime > 0.08) {
        lastHudTime = now;
        const hSpd = Math.sqrt(p.vel.x ** 2 + p.vel.z ** 2) * 3.6;
        const isAirborne = p.pos.y > 0.35;

        let flightMode = 'GROUND IDLE';
        if (!hasBattery) flightMode = 'UNPOWERED (NO BATTERY - 0V)';
        else if (numProps === 0) flightMode = 'NO PROPELLERS (ZERO LIFT)';
        else if (numMotors < 4 || numProps < 4) flightMode = 'INCOMPLETE PROPULSION (< 4 ROTORS)';
        else if (!hasFC) flightMode = 'NO FLIGHT CONTROLLER (UNSTABILIZED)';
        else if (p.hoverMode) flightMode = 'AUTO-HOVER ACTIVE';
        else if (isAirborne) flightMode = 'AIRBORNE FLIGHT';

        setHud({
          altitude: parseFloat(p.pos.y.toFixed(1)),
          speed: parseFloat(hSpd.toFixed(1)),
          vSpd: parseFloat(p.vel.y.toFixed(1)),
          rpm: Math.round(rpm),
          pitch: parseFloat(((-p.rot.x * 180) / Math.PI).toFixed(1)),
          roll: parseFloat(((p.rot.z * 180) / Math.PI).toFixed(1)),
          yaw: Math.round(((p.rot.y * 180) / Math.PI) % 360),
          throttle: Math.round(p.throttle * 100),
          flightMode,
        });
      }

      renderer.render(scene, camera);
    };
    animate();

    // Window Resize Handler
    const handleResize = () => {
      if (!mountRef.current || !simRef.current.renderer || !simRef.current.camera) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      simRef.current.camera.aspect = w / h;
      simRef.current.camera.updateProjectionMatrix();
      simRef.current.renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (simRef.current.animFrame) cancelAnimationFrame(simRef.current.animFrame);
      if (simRef.current.audioCtx) {
        try { simRef.current.audioCtx.close(); } catch (e) {}
      }
      if (scenarioTimerRef.current) {
        clearInterval(scenarioTimerRef.current);
        scenarioTimerRef.current = null;
      }
      envTex.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, [camMode, installedComponents]);

  const resetPosition = () => {
    if (scenarioTimerRef.current) {
      clearInterval(scenarioTimerRef.current);
      scenarioTimerRef.current = null;
    }
    const p = simRef.current.physics;
    p.pos.set(0, 0.3, 0);
    p.vel.set(0, 0, 0);
    p.rot.set(0, 0, 0);
    p.throttle = 0;
    p.targetThrottle = 0;
    p.hoverMode = false;
    p.extraMass = 0;
    p.wind.set(0, 0, 0);
    p.maxThrust = (hasBattery && numProps > 0 && numMotors > 0) ? p.maxThrust : 0.0;
    setScenarioInfo({ active: false, title: '', countdown: 0, windText: '0.0 km/h', payloadText: '0.0 kg', pidStatus: 'NOMINAL STABLE' });
  };

  // Scenario Triggers with Real Physics Checks & Non-Overlapping Intervals
  const startScenario = (type) => {
    if (scenarioTimerRef.current) {
      clearInterval(scenarioTimerRef.current);
      scenarioTimerRef.current = null;
    }

    if (!hasBattery) {
      setScenarioInfo({
        active: true,
        title: '❌ SCENARIO ABORTED: Circuit Open',
        countdown: 0,
        windText: '0.0 km/h',
        payloadText: '0.0 kg',
        pidStatus: 'CRITICAL: No Battery Installed (0V). Motors cannot generate thrust.',
      });
      return;
    }

    if (!hasFC) {
      setScenarioInfo({
        active: true,
        title: '❌ SCENARIO ABORTED: Avionics Offline',
        countdown: 0,
        windText: '0.0 km/h',
        payloadText: '0.0 kg',
        pidStatus: 'CRITICAL: No Flight Controller. Closed-loop PID & stabilization offline.',
      });
      return;
    }

    if (numProps < 4 || numMotors < 4) {
      setScenarioInfo({
        active: true,
        title: '❌ SCENARIO ABORTED: Incomplete Propulsion',
        countdown: 0,
        windText: '0.0 km/h',
        payloadText: '0.0 kg',
        pidStatus: 'CRITICAL: Multirotor requires 4 Motors and 4 Propellers for lift.',
      });
      return;
    }

    const p = simRef.current.physics;
    const totalMass = p.mass + p.extraMass;
    const currentTWR = p.maxThrust / Math.max(totalMass * 9.81, 0.1);

    if (type === 'climb') {
      const canClimb = currentTWR >= 1.2;
      p.hoverMode = false;
      p.targetThrottle = canClimb ? 1.0 : 0.6;
      setScenarioInfo({
        active: true,
        title: '🏔️ High Altitude Climb (Target: 25m)',
        countdown: 6,
        windText: '0.0 km/h',
        payloadText: `${p.extraMass.toFixed(1)} kg`,
        pidStatus: canClimb ? 'CLIMBING (100% THRUST)' : '⚠️ LOW THRUST: Climb rate sluggish (TWR < 1.2:1)',
      });
      let cd = 6;
      scenarioTimerRef.current = setInterval(() => {
        cd--;
        if (cd <= 0) {
          clearInterval(scenarioTimerRef.current);
          scenarioTimerRef.current = null;
          p.hoverMode = true;
          p.targetAlt = canClimb ? 25.0 : Math.max(5.0, p.pos.y);
          setScenarioInfo((prev) => ({
            ...prev,
            active: false,
            pidStatus: canClimb ? '✓ ALTITUDE REACHED & HOLD' : '⚠️ CEILING LIMIT: Climb rate stalled',
          }));
        } else {
          setScenarioInfo((prev) => ({ ...prev, countdown: cd }));
        }
      }, 1000);
    } else if (type === 'payload') {
      p.extraMass = 1.5;
      const effectiveMass = p.mass + 1.5;
      const payloadTWR = p.maxThrust / (effectiveMass * 9.81);
      const canLift = payloadTWR >= 1.05;

      p.hoverMode = true;
      p.targetAlt = canLift ? Math.max(2.5, p.pos.y) : 0.3;

      setScenarioInfo({
        active: true,
        title: '📦 Heavy Payload Load Test (+1.5 kg)',
        countdown: 8,
        windText: '0.0 km/h',
        payloadText: '1.5 kg (Payload Attached)',
        pidStatus: canLift
          ? `✓ LIFT VERIFIED: Holding altitude (TWR: ${payloadTWR.toFixed(2)}:1)`
          : `🚨 OVERLOAD FAILURE: Mass (${effectiveMass.toFixed(2)}kg) exceeds motor lift! Drone sinking.`,
      });

      let cd = 8;
      scenarioTimerRef.current = setInterval(() => {
        cd--;
        if (cd <= 0) {
          clearInterval(scenarioTimerRef.current);
          scenarioTimerRef.current = null;
          p.extraMass = 0.0;
          p.targetAlt = Math.max(2.0, p.pos.y);
          setScenarioInfo((prev) => ({
            ...prev,
            active: false,
            payloadText: '0.0 kg (Cargo Released)',
            pidStatus: canLift ? '✓ TEST COMPLETE: Payload handled safely' : '⚠️ TEST FAILED: Overweight cargo detached',
          }));
        } else {
          setScenarioInfo((prev) => ({ ...prev, countdown: cd }));
        }
      }, 1000);
    } else if (type === 'wind') {
      const canHoldWind = currentTWR >= 1.5;
      p.wind.set(12.0, 0, 8.0);
      p.hoverMode = true;
      p.targetAlt = Math.max(3.0, p.pos.y);

      setScenarioInfo({
        active: true,
        title: '💨 Wind Shear Turbulence (15 m/s)',
        countdown: 10,
        windText: '54.0 km/h (Crosswind)',
        payloadText: `${p.extraMass.toFixed(1)} kg`,
        pidStatus: canHoldWind
          ? '✓ PID ATTITUDE CORRECTION ACTIVE: Holding position in shear'
          : '⚠️ DRIFT WARNING: Crosswind force exceeds lateral authority! Drone drifting.',
      });

      let cd = 10;
      scenarioTimerRef.current = setInterval(() => {
        cd--;
        if (cd <= 0) {
          clearInterval(scenarioTimerRef.current);
          scenarioTimerRef.current = null;
          p.wind.set(0, 0, 0);
          setScenarioInfo((prev) => ({
            ...prev,
            active: false,
            windText: '0.0 km/h (Calm)',
            pidStatus: canHoldWind ? '✓ RECOVERED STABLE' : '⚠️ WIND CLEARED: Re-centering position',
          }));
        } else {
          setScenarioInfo((prev) => ({ ...prev, countdown: cd }));
        }
      }, 1000);
    } else if (type === 'motor_fail') {
      const baseThrust = p.maxThrust;
      p.maxThrust = baseThrust * 0.72; // Loss of 1 motor
      const degradedTWR = p.maxThrust / (totalMass * 9.81);
      const canSurvive = degradedTWR >= 1.0;

      setScenarioInfo({
        active: true,
        title: '⚠️ Motor Failure Emergency (ESC Desync)',
        countdown: 8,
        windText: '0.0 km/h',
        payloadText: `${p.extraMass.toFixed(1)} kg`,
        pidStatus: canSurvive
          ? '⚠️ 3-ROTOR EMERGENCY TRIM: Failsafe holding altitude'
          : '🚨 CRITICAL STALL: Remaining 3-motor thrust cannot support drone weight!',
      });

      let cd = 8;
      scenarioTimerRef.current = setInterval(() => {
        cd--;
        if (cd <= 0) {
          clearInterval(scenarioTimerRef.current);
          scenarioTimerRef.current = null;
          p.maxThrust = baseThrust;
          setScenarioInfo((prev) => ({
            ...prev,
            active: false,
            pidStatus: canSurvive ? '✓ RECOVERY VERIFIED: System restored' : '⚠️ ESC RESET: Re-arming motors',
          }));
        } else {
          setScenarioInfo((prev) => ({ ...prev, countdown: cd }));
        }
      }, 1000);
    } else if (type === 'rtl') {
      p.hoverMode = true;
      p.targetAlt = 6.0;
      setScenarioInfo({
        active: true,
        title: '🏠 Failsafe Return-to-Launch (RTL)',
        countdown: 8,
        windText: '0.0 km/h',
        payloadText: `${p.extraMass.toFixed(1)} kg`,
        pidStatus: 'NAVIGATING TO HOME HELIPAD',
      });

      let cd = 8;
      scenarioTimerRef.current = setInterval(() => {
        cd--;
        if (cd === 4) {
          p.pos.set(0, 4.0, 0);
          autoLand();
          setScenarioInfo((prev) => ({ ...prev, pidStatus: 'OVER HOME PAD: DESCENT & TOUCHDOWN' }));
        }
        if (cd <= 0) {
          clearInterval(scenarioTimerRef.current);
          scenarioTimerRef.current = null;
          setScenarioInfo((prev) => ({ ...prev, active: false, pidStatus: '✓ TOUCHDOWN: Safely Landed on Home Pad' }));
        } else {
          setScenarioInfo((prev) => ({ ...prev, countdown: cd }));
        }
      }, 1000);
    }
  };

  // Autonomous Mission Handlers
  const handleAddWaypoint = () => {
    setWaypoints([
      ...waypoints,
      { x: waypointInput.x, y: waypointInput.y, z: waypointInput.z, label: `WP${waypoints.length + 1}` },
    ]);
  };

  const handleDispatchMission = () => {
    if (waypoints.length === 0) return;
    if (!hasBattery) {
      alert("⚠️ Cannot Dispatch Mission: No Battery Installed (0V Power). Electric circuit is open.");
      return;
    }
    if (!hasFC) {
      alert("⚠️ Cannot Dispatch Mission: Autonomous navigation requires a Flight Controller (PID Gyro & GPS loop).");
      return;
    }
    if (numProps < 4 || numMotors < 4) {
      alert("⚠️ Cannot Dispatch Mission: Multirotor requires 4 Motors and 4 Propellers for lift.");
      return;
    }
    setMissionDispatched(true);
    const p = simRef.current.physics;
    p.hoverMode = true;
    p.targetAlt = waypoints[0]?.y || 5.0;
    simRef.current.mission = {
      active: true,
      waypoints: waypoints.map((w) => ({ x: Number(w.x), y: Number(w.y), z: Number(w.z) })),
      currentIndex: 0,
    };
  };

  const handleCancelMission = () => {
    setMissionDispatched(false);
    if (simRef.current.mission) {
      simRef.current.mission.active = false;
    }
  };

  // Black Book Benchmark Runner
  const allBenchmarks = useMemo(() => [
    ...(SIMULATION_TESTS.Basic || []),
    ...(SIMULATION_TESTS.Advanced || []),
    ...(SIMULATION_TESTS.Extreme || []),
  ], []);

  const filteredBenchmarks = useMemo(() => {
    if (benchmarkCategory === 'All') return allBenchmarks;
    return allBenchmarks.filter((b) => b.category === benchmarkCategory);
  }, [allBenchmarks, benchmarkCategory]);

  const activeBenchmark = useMemo(() => {
    return allBenchmarks.find((b) => b.id === selectedBenchmarkId) || allBenchmarks[0];
  }, [allBenchmarks, selectedBenchmarkId]);

  const benchmarkMetrics = useMemo(() => {
    const totalWeight = installedComponents.reduce((acc, c) => acc + (c.weight || 0), 0) || 500;
    const motorList = installedComponents.filter((c) => c.category === 'motors');
    const totalThrust = motorList.reduce((acc, m) => acc + (m.thrust || 0), 0) || 3400;
    const twr = totalThrust / Math.max(totalWeight, 1);
    const twrVal = twr.toFixed(1);

    const hasFrame = installedComponents.some((c) => c.category === 'frames');
    const hasMotors = motorList.length >= 4;
    const hasProps = installedComponents.filter((c) => c.category === 'propellers').length >= 4;
    const hasBattery = installedComponents.some((c) => c.category === 'power');
    const fcComp = installedComponents.find((c) => c.category === 'electronics' && c.id.startsWith('fc-'));
    const isF7OrH7 = fcComp?.id === 'fc-f7' || fcComp?.id === 'fc-h7';

    const isComplete = hasFrame && hasMotors && hasProps && hasBattery && !!fcComp;

    let passed = false;
    let failureReasons = [];

    if (!isComplete) {
      failureReasons.push('Incomplete assembly: Missing essential components (Frame, 4 Motors, 4 Props, Battery, or FC).');
    }

    const testId = selectedBenchmarkId;

    if (testId === 'test-hover') {
      if (twr < 1.2) failureReasons.push(`Thrust-to-weight (${twrVal}:1) is too low for stable auto-hover. Minimum 1.2:1 required.`);
      if (!fcComp) failureReasons.push('Missing Flight Controller for closed-loop attitude stabilization.');
      passed = isComplete && twr >= 1.2 && !!fcComp;
    } else if (testId === 'test-ascent') {
      if (twr < 1.5) failureReasons.push(`Thrust-to-weight (${twrVal}:1) is insufficient for vertical climb. Minimum 1.5:1 required.`);
      passed = isComplete && twr >= 1.5;
    } else if (testId === 'test-yaw') {
      if (twr < 1.3) failureReasons.push(`Insufficient motor authority (${twrVal}:1 TWR) for crisp yaw response.`);
      passed = isComplete && twr >= 1.3 && hasMotors;
    } else if (testId === 'test-wind') {
      if (twr < 1.8) failureReasons.push(`Low thrust margin (${twrVal}:1 TWR). Wind shear exceeds attitude recovery limits. Minimum 1.8:1 required.`);
      passed = isComplete && twr >= 1.8;
    } else if (testId === 'test-speed') {
      if (twr < 2.2) failureReasons.push(`TWR (${twrVal}:1) cannot overcome high-speed aerodynamic drag to reach target dash velocity.`);
      passed = isComplete && twr >= 2.2;
    } else if (testId === 'test-flip') {
      if (twr < 3.0) failureReasons.push(`Acrobatic flip requires high burst authority (TWR >= 3.0:1). Current: ${twrVal}:1.`);
      passed = isComplete && twr >= 3.0;
    } else {
      passed = isComplete && twr >= 1.4;
    }

    // Dynamic Stability Score (0–100%) from TWR headroom, Gyro MCU loop, and frame rigidity
    let stability = 0;
    if (isComplete) {
      const twrStability = Math.min(1.0, twr / 1.6) * 45; // TWR headroom
      const fcStability = isF7OrH7 ? 35 : fcComp?.id === 'fc-f4' ? 30 : 15; // Gyro rate & MCU
      const frameItem = installedComponents.find((c) => c.category === 'frames');
      const frameRigidity = frameItem?.material?.includes('Carbon') ? 19 : 14;
      stability = Math.round(Math.min(99, twrStability + fcStability + frameRigidity));
    }

    // Dynamic Power Efficiency (0–100% derived from Actuator Disk loading)
    let efficiency = 0;
    if (isComplete && twr >= 1.0) {
      const propItem = installedComponents.find((c) => c.category === 'propellers');
      const propDia = parseFloat(propItem?.diameter) || 5.0;
      const diskAreaPerRotor = Math.PI * Math.pow((propDia * 0.0254) / 2, 2);
      const totalDiskArea = Math.max(diskAreaPerRotor * 4, 0.01);
      const diskLoading = (totalWeight / 1000) / totalDiskArea; // kg/m^2
      efficiency = Math.round(Math.min(97, Math.max(60, 96 - (diskLoading - 10) * 1.5)));
    }

    // Dynamic Response Time (ms) from rotor spool-up inertia & FC bus latency
    let responseTime = 'N/A';
    if (fcComp) {
      const fcLatency = isF7OrH7 ? 2 : 4; // ms
      const propItem = installedComponents.find((c) => c.category === 'propellers');
      const motorItem = installedComponents.find((c) => c.category === 'motors');
      const propWeight = propItem?.weight || 8;
      const motorThrust = motorItem?.thrust || 850;
      const mechanicalTimeConstant = Math.round((propWeight * 120) / Math.max(motorThrust, 100)); // ~8-14ms
      responseTime = `${fcLatency + mechanicalTimeConstant}ms`;
    }

    let recommendation = '';
    if (passed) {
      if (twr > 3.5) {
        recommendation = '✓ Acrobatic authority verified. Response latency < 15ms with high agile headroom.';
      } else {
        recommendation = '✓ Attitude PID loops stable. Thrust margins optimal for autonomous flight.';
      }
    } else {
      recommendation = `✗ TEST FAILED: ${failureReasons.join(' ')}`;
    }

    return {
      passed,
      stabilityScore: `${stability}% ${passed ? 'PASS' : 'FAIL'}`,
      powerEfficiency: `${efficiency}% ${passed ? 'PASS' : 'FAIL'}`,
      responseTime: `${responseTime} ${passed ? 'PASS' : 'FAIL'}`,
      thrustWeight: `${twrVal}:1 ${twr >= 1.4 ? 'PASS' : 'FAIL'}`,
      recommendation,
      failureReasons,
    };
  }, [installedComponents, selectedBenchmarkId]);

  useEffect(() => {
    let interval = null;
    if (isBenchmarkRunning) {
      const p = simRef.current.physics;
      if (hasBattery && hasFC && numProps >= 4 && numMotors >= 4) {
        p.hoverMode = true;
        p.targetAlt = 2.5;
      }

      interval = setInterval(() => {
        setBenchmarkProgress((prev) => {
          if (prev >= 100) {
            setIsBenchmarkRunning(false);
            setBenchmarkStatus(benchmarkMetrics.passed ? 'Passed' : 'Failed');
            return 100;
          }
          return prev + 2;
        });
      }, 80);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isBenchmarkRunning, benchmarkMetrics.passed, hasBattery, hasFC, numProps, numMotors]);

  const handleRunBenchmark = () => {
    setBenchmarkProgress(0);
    setBenchmarkStatus('Running');
    setIsBenchmarkRunning(true);
  };

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '1fr 380px',
      height: 'calc(100vh - 61px)',
      background: '#070a12',
      color: '#f1f5f9',
      overflow: 'hidden',
    }}>
      {/* ================= LEFT MAIN: 3D FLIGHT VIEWPORT & TELEMETRY ================= */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        height: '100%',
        overflow: 'hidden',
      }}>
        {/* 3D Viewport Box */}
        <div style={{
          position: 'relative',
          flex: 1,
          width: '100%',
          overflow: 'hidden',
          background: '#060b17',
        }}>
          {/* Canvas Mount */}
          <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

          {/* Top Bar inside Canvas (matching user screenshot) */}
          <div style={{
            position: 'absolute',
            top: '16px',
            left: '20px',
            right: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 10,
            pointerEvents: 'none',
          }}>
            {/* Title / Hint */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#f1f5f9',
              fontSize: '0.88rem',
              fontWeight: 600,
              background: 'rgba(7, 10, 18, 0.8)',
              padding: '7px 16px',
              borderRadius: '8px',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              pointerEvents: 'auto',
            }}>
              <PlaneTakeoff size={16} style={{ color: '#1ae5be' }} />
              <span>3D Flight Environment (Press SPACE to Fly)</span>
            </div>

            {/* Quick Action Buttons (Audio, Cam, Reset) */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              pointerEvents: 'auto',
            }}>
              {/* Engine Audio Toggle Button (Turns glowing bright green with live equalizer bars when ON!) */}
              <button
                onClick={toggleAudio}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: audioEnabled ? '1px solid #10b981' : '1px solid #1e293b',
                  background: audioEnabled ? '#10b981' : 'rgba(10, 16, 28, 0.85)',
                  color: audioEnabled ? '#05141b' : '#94a3b8',
                  boxShadow: audioEnabled ? '0 0 16px rgba(16, 185, 129, 0.6)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {audioEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                <span>Engine Audio: {audioEnabled ? 'ON' : 'OFF'}</span>
                {audioEnabled && (
                  <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: '2px', height: '14px', marginLeft: '4px' }}>
                    <span style={{ width: '2px', height: '60%', background: '#05141b', borderRadius: '1px', animation: 'pulse 0.7s infinite alternate' }} />
                    <span style={{ width: '2px', height: '100%', background: '#05141b', borderRadius: '1px', animation: 'pulse 0.4s infinite alternate' }} />
                    <span style={{ width: '2px', height: '40%', background: '#05141b', borderRadius: '1px', animation: 'pulse 0.6s infinite alternate' }} />
                    <span style={{ width: '2px', height: '80%', background: '#05141b', borderRadius: '1px', animation: 'pulse 0.5s infinite alternate' }} />
                  </span>
                )}
              </button>

              {/* Camera Mode Toggle Button */}
              <button
                onClick={() => {
                  const modes = ['chase', 'cockpit', 'orbit', 'top'];
                  const next = modes[(modes.indexOf(camMode) + 1) % modes.length];
                  setCamMode(next);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: 'rgba(10, 16, 28, 0.85)',
                  border: '1px solid #1e293b',
                  color: '#f1f5f9',
                }}
              >
                <Video size={16} style={{ color: '#1ae5be' }} />
                <span>Cam: {camMode.toUpperCase()}</span>
              </button>

              {/* Reset Helipad Button */}
              <button
                onClick={resetPosition}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: 'rgba(10, 16, 28, 0.85)',
                  border: '1px solid #1e293b',
                  color: '#94a3b8',
                }}
              >
                <RotateCcw size={15} />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Hardware & Avionics Critical Warning Banner */}
          {!isFlightReady && (
            <div style={{
              position: 'absolute',
              top: '64px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 30,
              background: 'rgba(239, 68, 68, 0.92)',
              backdropFilter: 'blur(8px)',
              border: '1px solid #fca5a5',
              color: '#ffffff',
              padding: '8px 20px',
              borderRadius: '8px',
              boxShadow: '0 4px 20px rgba(239, 68, 68, 0.45)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '0.80rem',
              fontWeight: 700,
              letterSpacing: '0.3px',
              maxWidth: '90%',
              pointerEvents: 'auto',
            }}>
              <AlertTriangle size={18} style={{ color: '#fff', flexShrink: 0 }} />
              <span>
                {!hasBattery
                  ? 'CRITICAL ALERT: No Battery Installed (0V). Electric circuit is open — motors cannot produce thrust.'
                  : !hasFC
                  ? 'AVIONICS ALERT: No Flight Controller Installed. Closed-loop PID gyro & auto-hover offline.'
                  : numProps < 4
                  ? 'AERODYNAMIC ALERT: Missing Propellers. Motors spinning bare shafts generate zero aerodynamic lift.'
                  : numMotors < 4
                  ? 'PROPULSION ALERT: Multirotor requires 4 Motors and 4 Propellers for balanced flight.'
                  : 'AIRFRAME ALERT: Missing Frame. Return to Builder to select a frame.'}
              </span>
            </div>
          )}

          {/* Cockpit HUD Overlays */}
          <div style={{
            position: 'absolute',
            top: !isFlightReady ? '114px' : '70px',
            left: '20px',
            right: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            pointerEvents: 'none',
            zIndex: 10,
            transition: 'top 0.2s ease',
          }}>
            {/* Left HUD Panel */}
            <div style={{
              background: 'rgba(7, 12, 24, 0.88)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(0, 240, 255, 0.3)',
              borderRadius: '10px',
              padding: '10px 16px',
              fontFamily: 'monospace',
              fontSize: '0.78rem',
              color: '#00f0ff',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>ALTITUDE:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.altitude} m</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>SPEED:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.speed} km/h</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>VERT SPEED:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.vSpd} m/s</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>ROTOR RPM:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.rpm} RPM</span>
              </div>
            </div>

            {/* Center Area: Flight Mode Pill & PFD Artificial Horizon */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              {/* Flight Mode Pill Badge */}
              <div style={{
                background: hud.flightMode?.includes('NO BATTERY') || hud.flightMode?.includes('NO PROPELLERS') || hud.flightMode?.includes('INCOMPLETE') || hud.flightMode?.includes('NO FLIGHT')
                  ? 'rgba(239, 68, 68, 0.25)'
                  : hud.flightMode === 'AUTO-HOVER ACTIVE'
                  ? 'linear-gradient(135deg, rgba(0, 240, 255, 0.25), rgba(16, 185, 129, 0.25))'
                  : hud.flightMode === 'AIRBORNE FLIGHT'
                  ? 'rgba(0, 240, 255, 0.2)'
                  : 'rgba(255, 255, 255, 0.06)',
                border: hud.flightMode?.includes('NO BATTERY') || hud.flightMode?.includes('NO PROPELLERS') || hud.flightMode?.includes('INCOMPLETE') || hud.flightMode?.includes('NO FLIGHT')
                  ? '1px solid #ef4444'
                  : hud.flightMode === 'AUTO-HOVER ACTIVE'
                  ? '1px solid #10b981'
                  : '1px solid #1e293b',
                color: hud.flightMode?.includes('NO BATTERY') || hud.flightMode?.includes('NO PROPELLERS') || hud.flightMode?.includes('INCOMPLETE') || hud.flightMode?.includes('NO FLIGHT')
                  ? '#f87171'
                  : hud.flightMode === 'AUTO-HOVER ACTIVE'
                  ? '#10b981'
                  : '#94a3b8',
                padding: '6px 18px',
                borderRadius: '20px',
                fontWeight: 700,
                fontSize: '0.76rem',
                letterSpacing: '1px',
                fontFamily: 'monospace',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
              }}>
                <div style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: hud.flightMode?.includes('NO BATTERY') || hud.flightMode?.includes('NO PROPELLERS') || hud.flightMode?.includes('INCOMPLETE') || hud.flightMode?.includes('NO FLIGHT')
                    ? '#ef4444'
                    : hud.flightMode === 'AUTO-HOVER ACTIVE'
                    ? '#10b981'
                    : '#64748b',
                  boxShadow: hud.flightMode?.includes('NO BATTERY') || hud.flightMode?.includes('NO PROPELLERS') || hud.flightMode?.includes('INCOMPLETE') || hud.flightMode?.includes('NO FLIGHT')
                    ? '0 0 8px #ef4444'
                    : hud.flightMode === 'AUTO-HOVER ACTIVE'
                    ? '0 0 8px #10b981'
                    : 'none',
                }} />
                <span>{hud.flightMode}</span>
              </div>

              {/* Primary Flight Display (PFD) Artificial Horizon Gauge */}
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                background: 'rgba(7, 12, 24, 0.92)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(0, 240, 255, 0.35)',
                borderRadius: '12px',
                padding: '5px 8px',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
              }}>
                <div style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '50%',
                  position: 'relative',
                  overflow: 'hidden',
                  border: '2px solid rgba(0, 240, 255, 0.7)',
                  boxShadow: 'inset 0 0 8px rgba(0, 240, 255, 0.3)',
                  background: '#070f1e',
                }}>
                  {/* Dynamic Horizon disk rotating with -roll and translating with pitch */}
                  <div style={{
                    position: 'absolute',
                    width: '180%',
                    height: '180%',
                    top: '-40%',
                    left: '-40%',
                    transform: `rotate(${-hud.roll}deg) translateY(${Math.max(-26, Math.min(26, hud.pitch * 0.7))}px)`,
                    transition: 'transform 0.05s linear',
                  }}>
                    {/* Sky */}
                    <div style={{
                      height: '50%',
                      background: 'linear-gradient(to bottom, #0369a1, #0284c7)',
                      position: 'relative',
                    }}>
                      <div style={{ position: 'absolute', bottom: '10px', left: '32%', right: '32%', height: '1px', background: 'rgba(255,255,255,0.7)' }} />
                      <div style={{ position: 'absolute', bottom: '20px', left: '38%', right: '38%', height: '1px', background: 'rgba(255,255,255,0.5)' }} />
                    </div>
                    {/* Horizon line */}
                    <div style={{ height: '2px', background: '#38bdf8', boxShadow: '0 0 4px #00f0ff' }} />
                    {/* Ground */}
                    <div style={{
                      height: '50%',
                      background: 'linear-gradient(to bottom, #1e293b, #0f172a)',
                      position: 'relative',
                    }}>
                      <div style={{ position: 'absolute', top: '10px', left: '32%', right: '32%', height: '1px', background: 'rgba(255,255,255,0.7)' }} />
                      <div style={{ position: 'absolute', top: '20px', left: '38%', right: '38%', height: '1px', background: 'rgba(255,255,255,0.5)' }} />
                    </div>
                  </div>

                  {/* Fixed Center Reticle */}
                  <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    pointerEvents: 'none',
                  }}>
                    <div style={{ width: '10px', height: '2px', background: '#f59e0b', boxShadow: '0 0 4px #f59e0b' }} />
                    <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: '#f59e0b', boxShadow: '0 0 5px #f59e0b' }} />
                    <div style={{ width: '10px', height: '2px', background: '#f59e0b', boxShadow: '0 0 4px #f59e0b' }} />
                  </div>

                  {/* Top Pointer */}
                  <div style={{
                    position: 'absolute',
                    top: '2px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 0,
                    height: 0,
                    borderLeft: '4px solid transparent',
                    borderRight: '4px solid transparent',
                    borderTop: '5px solid #00f0ff',
                  }} />
                </div>

                <div style={{
                  fontSize: '0.62rem',
                  fontFamily: 'monospace',
                  color: '#00f0ff',
                  fontWeight: 700,
                  marginTop: '2px',
                  letterSpacing: '0.5px',
                }}>
                  P:{hud.pitch > 0 ? `+${hud.pitch}` : hud.pitch}° R:{hud.roll > 0 ? `+${hud.roll}` : hud.roll}°
                </div>
              </div>
            </div>

            {/* Right HUD Panel */}
            <div style={{
              background: 'rgba(7, 12, 24, 0.88)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(0, 240, 255, 0.3)',
              borderRadius: '10px',
              padding: '10px 16px',
              fontFamily: 'monospace',
              fontSize: '0.78rem',
              color: '#00f0ff',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>PITCH:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.pitch}°</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>ROLL:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.roll}°</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>YAW:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.yaw}°</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
                <span style={{ color: '#94a3b8' }}>THROTTLE:</span> <span style={{ color: '#fff', fontWeight: 700 }}>{hud.throttle}%</span>
              </div>
            </div>
          </div>

          {/* Bottom Keyboard Hint Bar */}
          <div style={{
            position: 'absolute',
            bottom: '16px',
            left: '20px',
            right: '20px',
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 10,
          }}>
            <div style={{
              background: 'rgba(7, 12, 24, 0.85)',
              backdropFilter: 'blur(10px)',
              border: '1px solid #1e293b',
              borderRadius: '20px',
              padding: '6px 20px',
              fontFamily: 'monospace',
              fontSize: '0.74rem',
              color: '#94a3b8',
              whiteSpace: 'nowrap',
            }}>
              Hold <strong style={{ color: '#1ae5be' }}>SPACE</strong> to ascend | <strong style={{ color: '#1ae5be' }}>W/A/S/D</strong> to steer | <strong style={{ color: '#1ae5be' }}>Q/E</strong> to rotate | <strong style={{ color: '#1ae5be' }}>H</strong> hover
            </div>
          </div>
        </div>

        {/* 4 Telemetry Dial Gauges at Bottom */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '12px',
          padding: '12px 20px',
          background: '#070a14',
          borderTop: '1px solid #162032',
        }}>
          {[
            { label: '↕ Flight Altitude', val: hud.altitude, unit: 'm', pct: Math.min(100, (hud.altitude / 30) * 100), color: '#00f0ff' },
            { label: '⚙ Throttle Power', val: hud.throttle, unit: '%', pct: hud.throttle, color: '#10b981' },
            { label: '⚡ Rotor Velocity', val: hud.rpm, unit: 'RPM', pct: (hud.rpm / 6500) * 100, color: '#a855f7' },
            { label: '💨 Horizontal Speed', val: hud.speed, unit: 'km/h', pct: Math.min(100, (hud.speed / 40) * 100), color: '#f59e0b' },
          ].map((d, i) => (
            <div key={i} style={{
              background: '#0d1526',
              border: '1px solid #192438',
              borderRadius: '8px',
              padding: '10px 14px',
            }}>
              <div style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
                {d.label}
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: '1.15rem', fontWeight: 700, color: '#ffffff' }}>
                {d.val} <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{d.unit}</span>
              </div>
              <div style={{ width: '100%', height: '4px', background: '#131e33', borderRadius: '2px', marginTop: '6px', overflow: 'hidden' }}>
                <div style={{
                  width: `${d.pct}%`,
                  height: '100%',
                  background: d.color,
                  transition: 'width 0.1s ease',
                  boxShadow: `0 0 8px ${d.color}`,
                }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ================= RIGHT PANEL: CONTROLS, SCENARIOS, MISSION, BENCHMARKS ================= */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        background: '#0a0f1d',
        borderLeft: '1px solid #162032',
        overflow: 'hidden',
      }}>
        {/* Tab Switcher Header (matching user screenshot) */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid #162032',
          background: '#070a14',
        }}>
          {[
            { id: 'controls', label: 'CONTROLS', icon: Gamepad2 },
            { id: 'scenarios', label: 'SCENARIOS', icon: Flag },
            { id: 'mission', label: 'MISSION', icon: MapPin },
            { id: 'benchmarks', label: 'TESTS', icon: ClipboardCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '12px 4px',
                  background: 'none',
                  border: 'none',
                  borderBottom: isActive ? '2px solid #1ae5be' : '2px solid transparent',
                  color: isActive ? '#1ae5be' : '#64748b',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  letterSpacing: '0.8px',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                }}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Container */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          
          {/* ================= TAB 1: CONTROLS ================= */}
          {activeTab === 'controls' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Big Auto Takeoff Button (Cyan gradient matching screenshot) */}
              <button
                onClick={autoTakeoff}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #10e6d6, #00d2ff)',
                  color: '#071321',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  letterSpacing: '0.8px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 0 16px rgba(16, 230, 214, 0.4)',
                  transition: 'all 0.2s',
                }}
              >
                <PlaneTakeoff size={18} />
                <span>AUTO TAKEOFF (HOVER 5M)</span>
              </button>

              {/* Big Auto Land Safely Button (Orange/Red gradient matching screenshot) */}
              <button
                onClick={autoLand}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #f97316, #ef4444)',
                  color: '#ffffff',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  letterSpacing: '0.8px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 0 16px rgba(239, 68, 68, 0.35)',
                  transition: 'all 0.2s',
                }}
              >
                <Anchor size={18} />
                <span>AUTO LAND SAFELY</span>
              </button>

              {/* Directional Flight Pad Section */}
              <div style={{ marginTop: '8px' }}>
                <div style={{
                  fontSize: '0.72rem',
                  color: '#64748b',
                  letterSpacing: '0.8px',
                  textTransform: 'uppercase',
                  fontWeight: 600,
                  marginBottom: '10px',
                }}>
                  ⌖ Directional Flight Pad
                </div>

                {/* 3x3 Flight Pad Matrix */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '8px',
                }}>
                  {/* Row 1 */}
                  <div />
                  <button
                    onMouseDown={() => { simRef.current.keys['KeyW'] = true; }}
                    onMouseUp={() => { simRef.current.keys['KeyW'] = false; }}
                    onTouchStart={() => { simRef.current.keys['KeyW'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['KeyW'] = false; }}
                    style={{
                      background: '#0d1526',
                      border: '1px solid #1e293b',
                      color: '#f1f5f9',
                      padding: '12px 6px',
                      borderRadius: '8px',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ↑ Forward (W)
                  </button>
                  <div />

                  {/* Row 2 */}
                  <button
                    onMouseDown={() => { simRef.current.keys['KeyA'] = true; }}
                    onMouseUp={() => { simRef.current.keys['KeyA'] = false; }}
                    onTouchStart={() => { simRef.current.keys['KeyA'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['KeyA'] = false; }}
                    style={{
                      background: '#0d1526',
                      border: '1px solid #1e293b',
                      color: '#f1f5f9',
                      padding: '12px 6px',
                      borderRadius: '8px',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ← Bank Left (A)
                  </button>

                  <button
                    onClick={toggleHover}
                    style={{
                      background: 'rgba(26, 229, 190, 0.2)',
                      border: '1px solid #1ae5be',
                      color: '#1ae5be',
                      padding: '12px 6px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '2px',
                    }}
                  >
                    <Anchor size={14} />
                    <span>Hover</span>
                  </button>

                  <button
                    onMouseDown={() => { simRef.current.keys['KeyD'] = true; }}
                    onMouseUp={() => { simRef.current.keys['KeyD'] = false; }}
                    onTouchStart={() => { simRef.current.keys['KeyD'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['KeyD'] = false; }}
                    style={{
                      background: '#0d1526',
                      border: '1px solid #1e293b',
                      color: '#f1f5f9',
                      padding: '12px 6px',
                      borderRadius: '8px',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    → Bank Right (D)
                  </button>

                  {/* Row 3 */}
                  <button
                    onMouseDown={() => { simRef.current.keys['KeyQ'] = true; }}
                    onMouseUp={() => { simRef.current.keys['KeyQ'] = false; }}
                    onTouchStart={() => { simRef.current.keys['KeyQ'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['KeyQ'] = false; }}
                    style={{
                      background: '#0d1526',
                      border: '1px solid #1e293b',
                      color: '#f1f5f9',
                      padding: '12px 6px',
                      borderRadius: '8px',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ↺ Yaw Left (Q)
                  </button>

                  <button
                    onMouseDown={() => { simRef.current.keys['KeyS'] = true; }}
                    onMouseUp={() => { simRef.current.keys['KeyS'] = false; }}
                    onTouchStart={() => { simRef.current.keys['KeyS'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['KeyS'] = false; }}
                    style={{
                      background: '#0d1526',
                      border: '1px solid #1e293b',
                      color: '#f1f5f9',
                      padding: '12px 6px',
                      borderRadius: '8px',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ↓ Backward (S)
                  </button>

                  <button
                    onMouseDown={() => { simRef.current.keys['KeyE'] = true; }}
                    onMouseUp={() => { simRef.current.keys['KeyE'] = false; }}
                    onTouchStart={() => { simRef.current.keys['KeyE'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['KeyE'] = false; }}
                    style={{
                      background: '#0d1526',
                      border: '1px solid #1e293b',
                      color: '#f1f5f9',
                      padding: '12px 6px',
                      borderRadius: '8px',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ↻ Yaw Right (E)
                  </button>
                </div>

                {/* Row 4: Throttle UP and DOWN Buttons */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '8px',
                  marginTop: '10px',
                }}>
                  <button
                    onMouseDown={() => { simRef.current.keys['Space'] = true; }}
                    onMouseUp={() => { simRef.current.keys['Space'] = false; }}
                    onTouchStart={() => { simRef.current.keys['Space'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['Space'] = false; }}
                    style={{
                      background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                      border: 'none',
                      color: '#ffffff',
                      padding: '12px 8px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                    }}
                  >
                    <span>▲ Throttle UP (Space)</span>
                  </button>

                  <button
                    onMouseDown={() => { simRef.current.keys['ShiftLeft'] = true; }}
                    onMouseUp={() => { simRef.current.keys['ShiftLeft'] = false; }}
                    onTouchStart={() => { simRef.current.keys['ShiftLeft'] = true; }}
                    onTouchEnd={() => { simRef.current.keys['ShiftLeft'] = false; }}
                    style={{
                      background: 'linear-gradient(135deg, #7c3aed, #5b21b6)',
                      border: 'none',
                      color: '#ffffff',
                      padding: '12px 8px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                    }}
                  >
                    <span>▼ Throttle DOWN (Shift)</span>
                  </button>
                </div>
              </div>

              {/* Keyboard Shortcuts Reference Box (matching screenshot) */}
              <div style={{
                marginTop: '10px',
                background: '#070a14',
                border: '1px solid #1a253a',
                borderRadius: '10px',
                padding: '12px 14px',
              }}>
                <div style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase',
                  marginBottom: '8px',
                }}>
                  ⌨ Keyboard Shortcuts
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.76rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Ascend (Throttle Up):</span>
                    <span style={{ color: '#00f0ff', fontFamily: 'monospace', fontWeight: 600 }}>Space</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Descend (Throttle Down):</span>
                    <span style={{ color: '#00f0ff', fontFamily: 'monospace', fontWeight: 600 }}>Shift</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Forward / Backward:</span>
                    <span style={{ color: '#00f0ff', fontFamily: 'monospace', fontWeight: 600 }}>W / S</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Bank Left / Right:</span>
                    <span style={{ color: '#00f0ff', fontFamily: 'monospace', fontWeight: 600 }}>A / D</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Yaw Rotation:</span>
                    <span style={{ color: '#00f0ff', fontFamily: 'monospace', fontWeight: 600 }}>Q / E</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Auto-Hover Mode:</span>
                    <span style={{ color: '#00f0ff', fontFamily: 'monospace', fontWeight: 600 }}>H</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Takeoff / Land:</span>
                    <span style={{ color: '#00f0ff', fontFamily: 'monospace', fontWeight: 600 }}>T / L</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: SCENARIOS ================= */}
          {activeTab === 'scenarios' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {scenarioInfo.active && (
                <div style={{
                  background: scenarioInfo.pidStatus.includes('OVERLOAD') || scenarioInfo.pidStatus.includes('CRITICAL') || scenarioInfo.pidStatus.includes('DRIFT') || scenarioInfo.pidStatus.includes('FAILED')
                    ? 'rgba(239, 68, 68, 0.12)'
                    : 'rgba(0, 240, 255, 0.1)',
                  border: scenarioInfo.pidStatus.includes('OVERLOAD') || scenarioInfo.pidStatus.includes('CRITICAL') || scenarioInfo.pidStatus.includes('DRIFT') || scenarioInfo.pidStatus.includes('FAILED')
                    ? '1px solid #ef4444'
                    : '1px solid #00f0ff',
                  borderRadius: '10px',
                  padding: '12px',
                  fontSize: '0.78rem',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontWeight: 700, color: '#f1f5f9', fontSize: '0.84rem' }}>{scenarioInfo.title}</span>
                    <span style={{
                      fontSize: '0.72rem',
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      color: '#f59e0b',
                      background: 'rgba(245, 158, 11, 0.15)',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                    }}>
                      {scenarioInfo.countdown}s remaining
                    </span>
                  </div>
                  <div style={{
                    color: scenarioInfo.pidStatus.includes('OVERLOAD') || scenarioInfo.pidStatus.includes('CRITICAL') || scenarioInfo.pidStatus.includes('FAILED')
                      ? '#ef4444'
                      : scenarioInfo.pidStatus.includes('DRIFT') || scenarioInfo.pidStatus.includes('WARNING')
                      ? '#f59e0b'
                      : '#10b981',
                    fontWeight: 600,
                    marginBottom: '4px',
                  }}>
                    Status: {scenarioInfo.pidStatus}
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: '0.72rem' }}>
                    Wind: {scenarioInfo.windText} | Extra Cargo: {scenarioInfo.payloadText}
                  </div>
                </div>
              )}

              {[
                { id: 'wind', title: 'Wind Shear Turbulence', desc: 'Simulates 15 m/s turbulent crosswinds testing attitude correction', icon: Wind, color: '#00f0ff' },
                { id: 'climb', title: 'High Altitude Climb', desc: 'Full throttle climb to 25 meters measuring motor thermals', icon: ArrowUp, color: '#10b981' },
                { id: 'motor_fail', title: 'Motor Failure Recovery', desc: 'Simulates ESC desync and tests failsafe attitude trim', icon: AlertTriangle, color: '#ef4444' },
                { id: 'payload', title: 'Heavy Payload Load Test', desc: 'Appends 1.5kg external cargo payload to test lift capacity', icon: Package, color: '#f59e0b' },
                { id: 'rtl', title: 'Failsafe Return-to-Launch', desc: 'Emergency autonomous navigation returning to home coordinates', icon: Anchor, color: '#a855f7' },
              ].map((sc) => {
                const Icon = sc.icon;
                return (
                  <div
                    key={sc.id}
                    onClick={() => startScenario(sc.id)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '10px',
                      background: '#0d1526',
                      border: '1px solid #1a253a',
                      cursor: 'pointer',
                      transition: 'all 0.18s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = sc.color;
                      e.currentTarget.style.background = '#111b30';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = '#1a253a';
                      e.currentTarget.style.background = '#0d1526';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: sc.color,
                        flexShrink: 0,
                      }}>
                        <Icon size={18} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#f1f5f9' }}>
                          {sc.title}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                          {sc.desc}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ================= TAB 3: MISSION ================= */}
          {activeTab === 'mission' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{
                fontSize: '0.74rem',
                color: '#94a3b8',
                lineHeight: 1.4,
              }}>
                Autonomous waypoint flight sequencing with GPS terrain guidance.
              </div>

              {/* Waypoint Coordinates Input */}
              <div style={{
                background: '#070a14',
                border: '1px solid #1a253a',
                borderRadius: '10px',
                padding: '12px',
              }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '8px' }}>
                  Add Custom Waypoint (m):
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  <input
                    type="number"
                    placeholder="X (m)"
                    value={waypointInput.x}
                    onChange={(e) => setWaypointInput({ ...waypointInput, x: parseFloat(e.target.value) || 0 })}
                    style={{ padding: '6px', background: '#0d1526', border: '1px solid #1e293b', color: '#fff', borderRadius: '6px', fontSize: '0.76rem', textAlign: 'center' }}
                  />
                  <input
                    type="number"
                    placeholder="Alt Y (m)"
                    value={waypointInput.y}
                    onChange={(e) => setWaypointInput({ ...waypointInput, y: parseFloat(e.target.value) || 0 })}
                    style={{ padding: '6px', background: '#0d1526', border: '1px solid #1e293b', color: '#fff', borderRadius: '6px', fontSize: '0.76rem', textAlign: 'center' }}
                  />
                  <input
                    type="number"
                    placeholder="Z (m)"
                    value={waypointInput.z}
                    onChange={(e) => setWaypointInput({ ...waypointInput, z: parseFloat(e.target.value) || 0 })}
                    style={{ padding: '6px', background: '#0d1526', border: '1px solid #1e293b', color: '#fff', borderRadius: '6px', fontSize: '0.76rem', textAlign: 'center' }}
                  />
                </div>

                <button
                  onClick={handleAddWaypoint}
                  style={{
                    width: '100%',
                    marginTop: '8px',
                    padding: '8px',
                    borderRadius: '6px',
                    background: 'rgba(26, 229, 190, 0.15)',
                    border: '1px solid #1ae5be',
                    color: '#1ae5be',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  + Add Waypoint
                </button>
              </div>

              {/* Waypoints List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {waypoints.map((wp, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: '#0d1526',
                      border: '1px solid #1a253a',
                      fontSize: '0.76rem',
                    }}
                  >
                    <span style={{ color: '#1ae5be', fontWeight: 600 }}>{wp.label}</span>
                    <span style={{ color: '#64748b', fontFamily: 'monospace' }}>
                      ({wp.x}, {wp.y}, {wp.z})
                    </span>
                  </div>
                ))}
              </div>

              {/* Action Buttons */}
              <button
                onClick={missionDispatched ? handleCancelMission : handleDispatchMission}
                disabled={waypoints.length === 0}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '8px',
                  background: missionDispatched ? '#ef4444' : '#1ae5be',
                  border: 'none',
                  color: missionDispatched ? '#ffffff' : '#070a12',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: waypoints.length === 0 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                {missionDispatched ? '🛑 Abort Mission (Cancel)' : '🚀 Dispatch Autonomous Mission'}
              </button>

              <button
                onClick={() => setWaypoints([])}
                style={{
                  width: '100%',
                  padding: '8px',
                  borderRadius: '6px',
                  background: 'none',
                  border: '1px solid #1e293b',
                  color: '#64748b',
                  fontSize: '0.74rem',
                  cursor: 'pointer',
                }}
              >
                Clear Waypoints
              </button>
            </div>
          )}

          {/* ================= TAB 4: BENCHMARKS (BLACK BOOK) ================= */}
          {activeTab === 'benchmarks' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                University Black Book automated aerodynamic benchmarks and validation scorecard.
              </div>

              {/* Category Filter Pills (All, Basic, Advanced, Extreme) */}
              <div style={{ display: 'flex', gap: '6px', background: '#070a14', padding: '4px', borderRadius: '8px', border: '1px solid #1a253a' }}>
                {['All', 'Basic', 'Advanced', 'Extreme'].map((cat) => {
                  const isAct = benchmarkCategory === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setBenchmarkCategory(cat)}
                      style={{
                        flex: 1,
                        padding: '5px 0',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        borderRadius: '6px',
                        border: 'none',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        background: isAct ? '#1ae5be' : 'transparent',
                        color: isAct ? '#070a12' : '#94a3b8',
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Benchmark Cards List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                {filteredBenchmarks.map((bench) => {
                  const isSel = selectedBenchmarkId === bench.id;
                  const catColor = bench.category === 'Extreme' ? '#ef4444' : bench.category === 'Advanced' ? '#a855f7' : '#00f0ff';
                  return (
                    <div
                      key={bench.id}
                      onClick={() => {
                        setSelectedBenchmarkId(bench.id);
                        setBenchmarkStatus('Ready');
                        setBenchmarkProgress(0);
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: isSel ? 'rgba(26, 229, 190, 0.08)' : '#0d1526',
                        border: isSel ? '1px solid #1ae5be' : '1px solid #1a253a',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#f1f5f9' }}>
                            {bench.name}
                          </span>
                          <span style={{
                            fontSize: '0.62rem',
                            padding: '1px 5px',
                            borderRadius: '4px',
                            background: 'rgba(255,255,255,0.06)',
                            color: catColor,
                            fontWeight: 600,
                          }}>
                            {bench.category}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontFamily: 'monospace' }}>
                          {bench.duration}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '2px' }}>
                        {bench.description}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Run Benchmark Button */}
              <button
                onClick={handleRunBenchmark}
                disabled={isBenchmarkRunning}
                style={{
                  width: '100%',
                  padding: '11px',
                  borderRadius: '8px',
                  background: isBenchmarkRunning ? 'rgba(26, 229, 190, 0.3)' : '#1ae5be',
                  border: 'none',
                  color: '#070a12',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: isBenchmarkRunning ? 'not-allowed' : 'pointer',
                  transition: 'background 0.2s ease',
                }}
              >
                {isBenchmarkRunning ? `Executing (${benchmarkProgress}%)...` : `Run ${activeBenchmark?.name || 'Selected Test'}`}
              </button>

              {/* Status & Results Card */}
              <div style={{
                background: '#070a14',
                border: benchmarkStatus === 'Passed'
                  ? '1px solid rgba(16, 185, 129, 0.5)'
                  : benchmarkStatus === 'Failed'
                  ? '1px solid rgba(239, 68, 68, 0.5)'
                  : '1px solid #1a253a',
                borderRadius: '10px',
                padding: '14px',
                transition: 'border 0.2s ease',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.76rem', color: '#94a3b8' }}>Status</span>
                  <span style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    letterSpacing: '0.5px',
                    color: benchmarkStatus === 'Passed' ? '#10b981' : benchmarkStatus === 'Failed' ? '#ef4444' : '#f59e0b',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: benchmarkStatus === 'Passed'
                      ? 'rgba(16, 185, 129, 0.12)'
                      : benchmarkStatus === 'Failed'
                      ? 'rgba(239, 68, 68, 0.12)'
                      : 'rgba(245, 158, 11, 0.12)',
                  }}>
                    {benchmarkStatus.toUpperCase()}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '10px' }}>
                  <div style={{ background: '#0d1526', padding: '8px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Stability Score</div>
                    <div style={{
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      color: benchmarkMetrics.stabilityScore.includes('FAIL') ? '#ef4444' : '#10b981',
                    }}>
                      {benchmarkStatus === 'Passed' || benchmarkStatus === 'Failed' ? benchmarkMetrics.stabilityScore : '—'}
                    </div>
                  </div>
                  <div style={{ background: '#0d1526', padding: '8px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Power Efficiency</div>
                    <div style={{
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      color: benchmarkMetrics.powerEfficiency.includes('FAIL') ? '#ef4444' : '#10b981',
                    }}>
                      {benchmarkStatus === 'Passed' || benchmarkStatus === 'Failed' ? benchmarkMetrics.powerEfficiency : '—'}
                    </div>
                  </div>
                  <div style={{ background: '#0d1526', padding: '8px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Response Time</div>
                    <div style={{
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      color: benchmarkMetrics.responseTime.includes('FAIL') ? '#ef4444' : '#10b981',
                    }}>
                      {benchmarkStatus === 'Passed' || benchmarkStatus === 'Failed' ? benchmarkMetrics.responseTime : '—'}
                    </div>
                  </div>
                  <div style={{ background: '#0d1526', padding: '8px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Thrust/Weight</div>
                    <div style={{
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      color: benchmarkMetrics.thrustWeight.includes('FAIL') ? '#ef4444' : '#10b981',
                    }}>
                      {benchmarkStatus === 'Passed' || benchmarkStatus === 'Failed' ? benchmarkMetrics.thrustWeight : '—'}
                    </div>
                  </div>
                </div>

                {(benchmarkStatus === 'Passed' || benchmarkStatus === 'Failed') && (
                  <div style={{
                    marginTop: '10px',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    background: benchmarkStatus === 'Passed' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                    border: benchmarkStatus === 'Passed' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                    fontSize: '0.72rem',
                    color: benchmarkStatus === 'Passed' ? '#cbd5e1' : '#fca5a5',
                    lineHeight: 1.4,
                  }}>
                    {benchmarkMetrics.recommendation}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
