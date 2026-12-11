import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Maximize2, Minimize2, RotateCcw, Grid, Palette } from 'lucide-react';
import { buildDrone3DModel } from '../utils/droneMeshBuilder';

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

    // Studio IBL Environment Reflections for PBR Carbon Fiber, Metals & Lens
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.85;

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't go too far below ground
    controls.minDistance = 2;
    controls.maxDistance = 25;
    controlsRef.current = controls;

    // Lighting (3-Point Studio Rig)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.7);
    scene.add(hemiLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight1.position.set(8, 12, 6);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.width = 2048;
    dirLight1.shadow.mapSize.height = 2048;
    dirLight1.shadow.bias = -0.0005;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x00f0ff, 0.75);
    dirLight2.position.set(-8, 4, -6);
    scene.add(dirLight2);

    // Grounded Shadow-Receiving Showroom Disc
    const floorGeo = new THREE.CircleGeometry(12, 64);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.45 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.08;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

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

    // Handle Resize (window resize + sidebar collapse/expand via ResizeObserver)
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (w <= 0 || h <= 0) return;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      envTex.dispose();
      pmremGenerator.dispose();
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
    if (!installedComponents || installedComponents.length === 0) return;

    // Build model from components
    const { droneGroup: model, propMeshes } = buildDrone3DModel(installedComponents);
    drone.add(model);
    propMeshesRef.current = propMeshes;
  }, [installedComponents]);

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
