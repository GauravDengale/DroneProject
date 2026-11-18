import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Maximize2, Minimize2, RotateCcw, Grid, Palette } from 'lucide-react';

export default function DroneForgeCanvas({
  installedComponents = [],
  isSimulating = false,
  simProgress = 0,
  activeTest = null,
  emptyPrompt = 'Drag components to build your drone',
}) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const droneGroupRef = useRef(null);
  const propMeshesRef = useRef([]);
  const animFrameRef = useRef(null);
  const gridHelperRef = useRef(null);
  const axesRef = useRef(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [themeMode, setThemeMode] = useState('dark');

  // Detect which parts are installed
  const hasFrame = installedComponents.some((c) => c.category === 'frames');
  const frameComp = installedComponents.find((c) => c.category === 'frames');
  const hasMotors = installedComponents.some((c) => c.category === 'motors');
  const motorComp = installedComponents.find((c) => c.category === 'motors');
  const hasProps = installedComponents.some((c) => c.category === 'propellers');
  const propComp = installedComponents.find((c) => c.category === 'propellers');
  const hasBattery = installedComponents.some((c) => c.category === 'power');
  const hasFC = installedComponents.some((c) => c.category === 'electronics');
  const hasCam = installedComponents.some((c) => c.category === 'cameras');
  const hasSensors = installedComponents.some((c) => c.category === 'sensors');

  // Total installed count
  const componentCount = installedComponents.length;

  // Initialize Three.js scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(themeMode === 'dark' ? 0x070a12 : 0x0f172a);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(5.5, 4.2, 6.5);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    // Clear previous children
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't go too far below ground
    controls.minDistance = 2;
    controls.maxDistance = 25;
    controlsRef.current = controls;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight1.position.set(8, 12, 6);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.width = 1024;
    dirLight1.shadow.mapSize.height = 1024;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x00f0ff, 0.6);
    dirLight2.position.set(-8, -4, -6);
    scene.add(dirLight2);

    // Floor Grid (matches Black Book with subtle cyan/purple grid lines)
    const gridHelper = new THREE.GridHelper(20, 20, 0x1e3a5f, 0x121e33);
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);
    gridHelperRef.current = gridHelper;

    // Custom Red Axis Cross lines (as shown in Figure 7.1, 7.2)
    const axesGroup = new THREE.Group();
    const axisMat = new THREE.LineBasicMaterial({
      color: 0xff3b5c,
      linewidth: 2,
      transparent: true,
      opacity: 0.65,
    });
    // X Axis
    const xGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-10, 0, 0),
      new THREE.Vector3(10, 0, 0),
    ]);
    const xLine = new THREE.Line(xGeo, axisMat);
    // Z Axis
    const zGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -10),
      new THREE.Vector3(0, 0, 10),
    ]);
    const zLine = new THREE.Line(zGeo, axisMat);
    axesGroup.add(xLine);
    axesGroup.add(zLine);
    scene.add(axesGroup);
    axesRef.current = axesGroup;

    // Drone Root Group
    const droneGroup = new THREE.Group();
    scene.add(droneGroup);
    droneGroupRef.current = droneGroup;

    // Animation Loop
    let clock = new THREE.Clock();
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();

      controls.update();

      // Spin propellers when simulating or hovering
      if (propMeshesRef.current.length > 0) {
        const propSpeed = isSimulating ? 35 : hasMotors ? 4 : 0;
        propMeshesRef.current.forEach((mesh, idx) => {
          mesh.rotation.y += (idx % 2 === 0 ? 1 : -1) * propSpeed * delta;
        });
      }

      // Drone flight dynamics during simulation
      if (droneGroupRef.current) {
        if (isSimulating && activeTest) {
          const progressRatio = Math.min(Math.max(simProgress / 100, 0), 1);

          if (activeTest.id === 'test-hover') {
            // Hover: Ascend to 1.8m and oscillate smoothly with micro-drifts
            const targetY = 1.8 * Math.min(progressRatio * 3, 1);
            droneGroupRef.current.position.y = targetY + Math.sin(time * 3) * 0.04;
            droneGroupRef.current.rotation.x = Math.sin(time * 2.5) * 0.02;
            droneGroupRef.current.rotation.z = Math.cos(time * 2.8) * 0.02;
          } else if (activeTest.id === 'test-ascent') {
            // Vertical Ascent: Rapid smooth climb up
            const targetY = progressRatio * 4.5;
            droneGroupRef.current.position.y = targetY;
            droneGroupRef.current.rotation.x = Math.sin(time * 4) * 0.03;
          } else if (activeTest.id === 'test-yaw') {
            // Yaw Rotation: Rotate around Y axis
            droneGroupRef.current.position.y = 1.8;
            droneGroupRef.current.rotation.y = progressRatio * Math.PI * 4; // 2 full revolutions
          } else if (activeTest.id === 'test-wind') {
            // Wind Gust: Dynamic attitude corrections
            droneGroupRef.current.position.y = 1.8 + Math.sin(time * 4) * 0.08;
            droneGroupRef.current.position.x = Math.sin(time * 2) * 0.3;
            droneGroupRef.current.rotation.z = Math.sin(time * 5) * 0.12; // tilt against gust
          } else if (activeTest.id === 'test-flip') {
            // Acrobatic Flip at mid-progress
            droneGroupRef.current.position.y = 2.2;
            if (progressRatio > 0.3 && progressRatio < 0.7) {
              const flipPhase = (progressRatio - 0.3) / 0.4;
              droneGroupRef.current.rotation.x = flipPhase * Math.PI * 2;
            } else {
              droneGroupRef.current.rotation.x = 0;
            }
          } else {
            // Default hover
            droneGroupRef.current.position.y = 1.6 + Math.sin(time * 2) * 0.05;
          }
        } else {
          // Reset to ground or resting position
          droneGroupRef.current.position.set(0, 0, 0);
          droneGroupRef.current.rotation.set(0, 0, 0);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    // Handle Resize
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (rendererRef.current?.domElement && container.contains(rendererRef.current.domElement)) {
        container.removeChild(rendererRef.current.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // Update background on theme change
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(themeMode === 'dark' ? 0x070a12 : 0x0f172a);
    }
  }, [themeMode]);

  // Update grid visibility
  useEffect(() => {
    if (gridHelperRef.current) gridHelperRef.current.visible = showGrid;
    if (axesRef.current) axesRef.current.visible = showGrid;
  }, [showGrid]);

  // Rebuild 3D Drone Model whenever installedComponents changes
  useEffect(() => {
    const drone = droneGroupRef.current;
    if (!drone) return;

    // Clear old children in droneGroup
    while (drone.children.length > 0) {
      const child = drone.children[0];
      drone.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
    propMeshesRef.current = [];

    // If nothing installed, render nothing
    if (installedComponents.length === 0) return;

    // 1. FRAME ASSEMBLY (Center Body + 4 Arms)
    if (hasFrame) {
      const isHFrame = frameComp?.id === 'frame-h450' || frameComp?.id === 'frame-lr500';
      const armLength = frameComp?.id === 'frame-lr500' ? 2.4 : frameComp?.id === 'frame-r210' ? 1.6 : 2.0;

      // Central plate / box (Teal/Dark Cyan matching Figure 7.2)
      const bodyGeo = new THREE.BoxGeometry(1.2, 0.36, 1.2);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x008b8b, // Dark Cyan matching Figure 7.2
        metalness: 0.6,
        roughness: 0.3,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.y = 0.36;
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      drone.add(bodyMesh);

      // Arm Material
      const armMat = new THREE.MeshStandardMaterial({
        color: 0x007a7a,
        metalness: 0.7,
        roughness: 0.35,
      });

      // 4 Arms
      const armAngles = isHFrame ? [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2] : [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

      armAngles.forEach((angle, idx) => {
        const armGeo = new THREE.BoxGeometry(armLength, 0.14, 0.18);
        const armMesh = new THREE.Mesh(armGeo, armMat);

        // Position & Rotate
        const xOffset = (Math.cos(angle) * armLength) / 2;
        const zOffset = (Math.sin(angle) * armLength) / 2;

        armMesh.position.set(xOffset, 0.34, zOffset);
        armMesh.rotation.y = -angle;
        armMesh.castShadow = true;
        drone.add(armMesh);

        // Calculate Motor Mount position at the end of the arm
        const mountX = Math.cos(angle) * armLength;
        const mountZ = Math.sin(angle) * armLength;

        // 2. MOTORS (if installed)
        if (hasMotors) {
          // Motor Canister (Red/Bronze metallic cylinder matching Figure 7.3)
          const motorGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.48, 20);
          const motorMat = new THREE.MeshStandardMaterial({
            color: 0x8b1c1c, // Crimson red matching Figure 7.3
            metalness: 0.8,
            roughness: 0.25,
          });
          const motorMesh = new THREE.Mesh(motorGeo, motorMat);
          motorMesh.position.set(mountX, 0.62, mountZ);
          motorMesh.castShadow = true;
          drone.add(motorMesh);

          // Motor Shaft / Top Bell
          const shaftGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.2, 16);
          const shaftMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.9, roughness: 0.2 });
          const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
          shaftMesh.position.set(mountX, 0.9, mountZ);
          drone.add(shaftMesh);

          // 3. PROPELLERS (if installed)
          if (hasProps) {
            // Propeller Blades (Vibrant Green matching Figure 7.4)
            const propGroup = new THREE.Group();
            propGroup.position.set(mountX, 0.98, mountZ);

            const bladeMat = new THREE.MeshStandardMaterial({
              color: 0x84cc16, // Lime green matching Figure 7.4
              metalness: 0.3,
              roughness: 0.3,
            });

            // Dual or Tri-blade
            const bladeCount = propComp?.blades || 2;
            const bladeLen = propComp?.id === 'prop-7x3' ? 1.8 : 1.4;

            for (let b = 0; b < bladeCount; b++) {
              const bAngle = (b * (Math.PI * 2)) / bladeCount;
              const bladeGeo = new THREE.BoxGeometry(bladeLen, 0.03, 0.18);
              const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
              bladeMesh.rotation.y = bAngle;
              bladeMesh.castShadow = true;
              propGroup.add(bladeMesh);
            }

            // Prop Nut
            const nutGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.08, 12);
            const nutMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.8 });
            const nutMesh = new THREE.Mesh(nutGeo, nutMat);
            nutMesh.position.y = 0.04;
            propGroup.add(nutMesh);

            drone.add(propGroup);
            propMeshesRef.current.push(propGroup);
          }
        }
      });
    }

    // 4. BATTERY (Power Pack underneath chassis)
    if (hasBattery) {
      const batGeo = new THREE.BoxGeometry(0.85, 0.32, 0.55);
      const batMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.4,
        roughness: 0.6,
      });
      const batMesh = new THREE.Mesh(batGeo, batMat);
      batMesh.position.set(0, 0.08, 0);
      batMesh.castShadow = true;
      drone.add(batMesh);

      // Yellow LiPo warning strap
      const strapGeo = new THREE.BoxGeometry(0.2, 0.33, 0.57);
      const strapMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
      const strapMesh = new THREE.Mesh(strapGeo, strapMat);
      strapMesh.position.set(0, 0.08, 0);
      drone.add(strapMesh);
    }

    // 5. ELECTRONICS / FLIGHT CONTROLLER (Amber block matching Figure 7.5)
    if (hasFC) {
      const fcGeo = new THREE.BoxGeometry(0.58, 0.22, 0.58);
      const fcMat = new THREE.MeshStandardMaterial({
        color: 0xd97706, // Amber/Orange matching Figure 7.5
        metalness: 0.5,
        roughness: 0.3,
      });
      const fcMesh = new THREE.Mesh(fcGeo, fcMat);
      fcMesh.position.set(0, 0.65, 0);
      fcMesh.castShadow = true;
      drone.add(fcMesh);

      // Status LED dot
      const ledGeo = new THREE.SphereGeometry(0.04, 8, 8);
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      const ledMesh = new THREE.Mesh(ledGeo, ledMat);
      ledMesh.position.set(0.2, 0.77, 0.2);
      drone.add(ledMesh);
    }

    // 6. CAMERA (Front-mounted)
    if (hasCam) {
      const camMount = new THREE.Group();
      camMount.position.set(0, 0.42, 0.68);
      camMount.rotation.x = -0.3; // 17 deg uptilt

      const camBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.22, 0.25),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.3 })
      );
      const camLens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: 0x00f0ff, metalness: 0.9, roughness: 0.1 })
      );
      camLens.rotation.x = Math.PI / 2;
      camLens.position.z = 0.14;

      camMount.add(camBody);
      camMount.add(camLens);
      drone.add(camMount);
    }

    // 7. SENSORS (LiDAR top disc)
    if (hasSensors) {
      const lidarGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16);
      const lidarMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.7 });
      const lidarMesh = new THREE.Mesh(lidarGeo, lidarMat);
      lidarMesh.position.set(0, hasFC ? 0.84 : 0.6, 0);
      drone.add(lidarMesh);
    }
  }, [installedComponents, hasFrame, hasMotors, hasProps, hasBattery, hasFC, hasCam, hasSensors]);

  // Reset Camera View
  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(5.5, 4.2, 6.5);
    controlsRef.current.target.set(0, 0.6, 0);
    controlsRef.current.update();
  };

  // Fullscreen Toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#070a12' }}>
      {/* 3D WebGL Canvas Viewport */}
      <div ref={containerRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />

      {/* Top Header Overlay Bar */}
      <div style={{
        position: 'absolute',
        top: '14px',
        left: '20px',
        right: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        pointerEvents: 'none',
      }}>
        {/* Title */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          color: '#f1f5f9',
          fontSize: '0.9rem',
          fontWeight: 600,
          background: 'rgba(7, 10, 18, 0.75)',
          padding: '6px 14px',
          borderRadius: '8px',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#1ae5be', boxShadow: '0 0 8px #1ae5be' }} />
          <span>{isSimulating ? 'Simulation View' : '3D Workspace'}</span>
        </div>

        {/* Viewport Control Buttons */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          pointerEvents: 'auto',
        }}>
          {/* Theme Palette */}
          <button
            onClick={() => setThemeMode(themeMode === 'dark' ? 'navy' : 'dark')}
            title="Toggle theme background"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(13, 21, 38, 0.85)',
              border: '1px solid #1e293b',
              color: '#94a3b8',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            <Palette size={16} />
          </button>

          {/* Grid Toggle */}
          <button
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle coordinate grid"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: showGrid ? 'rgba(26, 229, 190, 0.2)' : 'rgba(13, 21, 38, 0.85)',
              border: showGrid ? '1px solid #1ae5be' : '1px solid #1e293b',
              color: showGrid ? '#1ae5be' : '#94a3b8',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            <Grid size={16} />
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            title="Fullscreen"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(13, 21, 38, 0.85)',
              border: '1px solid #1e293b',
              color: '#94a3b8',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          {/* Reset Camera */}
          <button
            onClick={handleResetCamera}
            title="Reset camera view"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(13, 21, 38, 0.85)',
              border: '1px solid #1e293b',
              color: '#94a3b8',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      {/* Floating prompt when workspace is empty */}
      {componentCount === 0 && !isSimulating && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'rgba(10, 16, 28, 0.85)',
          backdropFilter: 'blur(10px)',
          border: '1px solid #1e293b',
          borderRadius: '30px',
          padding: '12px 28px',
          color: '#94a3b8',
          fontSize: '0.92rem',
          fontWeight: 500,
          pointerEvents: 'none',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.4)',
        }}>
          {emptyPrompt}
        </div>
      )}

      {/* Bottom Left Component Count Badge (Matching Figure 7.1-7.5) */}
      {!isSimulating && (
        <div style={{
          position: 'absolute',
          bottom: '16px',
          left: '20px',
          background: 'rgba(10, 16, 28, 0.85)',
          backdropFilter: 'blur(6px)',
          border: '1px solid #1e293b',
          borderRadius: '20px',
          padding: '6px 14px',
          color: '#94a3b8',
          fontSize: '0.8rem',
          fontFamily: 'monospace',
          fontWeight: 600,
          pointerEvents: 'none',
        }}>
          Components: <span style={{ color: '#1ae5be' }}>{componentCount}</span>
        </div>
      )}
    </div>
  );
}
