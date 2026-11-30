import * as THREE from 'three';

/**
 * Generates a procedural 2x2 twill carbon fiber CanvasTexture for realistic airframe shading.
 */
function createCarbonTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0d131c';
  ctx.fillRect(0, 0, 64, 64);

  const cell = 8;
  for (let y = 0; y < 64; y += cell) {
    for (let x = 0; x < 64; x += cell) {
      const diag = ((x + y) / cell) % 2 === 0;
      ctx.fillStyle = diag ? '#1f2937' : '#0f172a';
      ctx.fillRect(x, y, cell - 1, cell - 1);
      ctx.fillStyle = diag ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.3)';
      ctx.fillRect(x, y, cell / 2, cell / 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Generates a radial gradient motion-blur disc texture for high-RPM spinning propellers.
 */
function createRotorDiscTexture(hexColor = '#84cc16') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cx = 128;
  const cy = 128;

  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.55, 'rgba(200, 220, 255, 0.14)');
  grad.addColorStop(0.88, 'rgba(255, 255, 255, 0.25)');
  grad.addColorStop(0.96, hexColor);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 126, 0, Math.PI * 2);
  ctx.fill();

  return new THREE.CanvasTexture(canvas);
}

/**
 * Creates a swept, curved aerodynamic airfoil propeller blade geometry via ExtrudeGeometry.
 */
function createAirfoilBladeGeometry(bladeLen = 0.88) {
  const shape = new THREE.Shape();
  // Root to swept tip planform
  shape.moveTo(0.06, -0.055);
  shape.bezierCurveTo(bladeLen * 0.35, -0.095, bladeLen * 0.72, -0.075, bladeLen, -0.025);
  shape.quadraticCurveTo(bladeLen * 1.03, 0.0, bladeLen, 0.035);
  shape.bezierCurveTo(bladeLen * 0.68, 0.072, bladeLen * 0.30, 0.075, 0.06, 0.045);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Procedurally generates a realistic 3D Three.js quadcopter model based on installed components.
 * Returns { droneGroup, propMeshes, propDiscs, strobeMeshes }
 */
export function buildDrone3DModel(installedComponents = []) {
  const droneGroup = new THREE.Group();
  const propMeshes = [];
  const propDiscs = [];
  const strobeMeshes = [];

  // Parse components
  const frameComp = installedComponents.find((c) => c.category === 'frames') || {
    id: 'frame-x250',
    name: 'X-Frame 250',
    weight: 120,
  };
  const motorList = installedComponents.filter((c) => c.category === 'motors');
  const propList = installedComponents.filter((c) => c.category === 'propellers');
  const batteryComp = installedComponents.find((c) => c.category === 'power');
  const fcComp = installedComponents.find((c) => c.category === 'electronics');
  const camComp = installedComponents.find((c) => c.category === 'cameras');
  const sensorComp = installedComponents.find((c) => c.category === 'sensors');

  const hasMotors = motorList.length > 0;
  const hasProps = propList.length > 0;
  const motorComp = motorList[0];
  const propComp = propList[0];

  // Determine frame geometry
  const isHFrame = frameComp.id === 'frame-h450' || frameComp.id === 'frame-lr500';
  let armLength = 1.95;
  if (frameComp.id === 'frame-r210') armLength = 1.55;
  if (frameComp.id === 'frame-lr500') armLength = 2.45;
  if (frameComp.id === 'frame-h450') armLength = 2.15;

  // PBR Materials (enhanced for IBL RoomEnvironment reflections)
  const carbonTex = createCarbonTexture();
  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex,
    color: 0x334155,
    metalness: 0.55,
    roughness: 0.28,
  });

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.88,
    roughness: 0.22,
  });

  const standoffMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4, // Anodized Cyan aluminum standoffs
    metalness: 0.94,
    roughness: 0.14,
  });

  const screwMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.15,
  });

  // 1. Multi-Plate Carbon Fiber Chassis
  const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 1.48), carbonMat);
  bottomPlate.position.set(0, 0.22, 0);
  bottomPlate.castShadow = true;
  bottomPlate.receiveShadow = true;
  droneGroup.add(bottomPlate);

  // Mid structural bay (electronics & 4-in-1 ESC heatsink shroud)
  const midCore = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 1.14), darkAlloyMat);
  midCore.position.set(0, 0.36, 0);
  midCore.castShadow = true;
  droneGroup.add(midCore);

  // Top canopy carbon plate
  const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 1.34), carbonMat);
  topPlate.position.set(0, 0.52, -0.02);
  topPlate.castShadow = true;
  droneGroup.add(topPlate);

  // 4 Anodized Hex Standoffs + Top M3 Screws
  const standoffPositions = [
    [0.42, 0.37, 0.54],
    [-0.42, 0.37, 0.54],
    [0.42, 0.37, -0.54],
    [-0.42, 0.37, -0.54],
  ];
  standoffPositions.forEach(([sx, sy, sz]) => {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.28, 6),
      standoffMat
    );
    standoff.position.set(sx, sy, sz);
    droneGroup.add(standoff);

    const screw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.025, 8),
      screwMat
    );
    screw.position.set(sx, 0.565, sz);
    droneGroup.add(screw);
  });

  // CNC Aluminum Front Camera Cage Side Plates
  [-0.18, 0.18].forEach((cx) => {
    const sidePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.28, 0.28),
      standoffMat
    );
    sidePlate.position.set(cx, 0.38, 0.64);
    droneGroup.add(sidePlate);
  });

  // 2. Arms, ESCs, 3-Phase Motor Wires, Navigation LEDs, Motors & Airfoil Propellers
  const armAngles = isHFrame
    ? [Math.PI / 6, (5 * Math.PI) / 6, (7 * Math.PI) / 6, (11 * Math.PI) / 6]
    : [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.92,
    roughness: 0.20,
  });

  const escMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    metalness: 0.35,
    roughness: 0.55,
  });

  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.2,
  });

  armAngles.forEach((angle, idx) => {
    // Tapered carbon arm
    const armGeo = new THREE.BoxGeometry(armLength, 0.09, 0.17);
    const armMesh = new THREE.Mesh(armGeo, carbonMat);
    const xOffset = (Math.cos(angle) * armLength) / 2;
    const zOffset = (Math.sin(angle) * armLength) / 2;

    armMesh.position.set(xOffset, 0.26, zOffset);
    armMesh.rotation.y = -angle;
    armMesh.castShadow = true;
    droneGroup.add(armMesh);

    const mountX = Math.cos(angle) * armLength;
    const mountZ = Math.sin(angle) * armLength;

    // Circular carbon motor mount pad at arm tip
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.09, 24),
      carbonMat
    );
    pad.position.set(mountX, 0.26, mountZ);
    pad.castShadow = true;
    droneGroup.add(pad);

    // Individual BLHeli ESC module mounted mid-arm
    const escX = Math.cos(angle) * (armLength * 0.54);
    const escZ = Math.sin(angle) * (armLength * 0.54);
    const escMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.22), escMat);
    escMesh.position.set(escX, 0.33, escZ);
    escMesh.rotation.y = -angle;
    droneGroup.add(escMesh);

    // 3-Phase Motor Cables running from ESC to Motor Base
    [-0.045, 0, 0.045].forEach((offset) => {
      const wireGroup = new THREE.Group();
      wireGroup.position.set(Math.cos(angle) * (armLength * 0.75), 0.32, Math.sin(angle) * (armLength * 0.75));
      wireGroup.rotation.y = -angle;
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, armLength * 0.42, 6),
        wireMat
      );
      wire.rotation.z = Math.PI / 2;
      wire.position.z = offset;
      wireGroup.add(wire);
      droneGroup.add(wireGroup);
    });

    // Arm-tip Navigation LED (Front Z > 0 = Emerald/Cyan, Rear Z < 0 = Red strobe)
    const isFront = mountZ > 0;
    const ledColor = isFront ? 0x10b981 : 0xef4444;
    const navLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: ledColor })
    );
    navLed.position.set(mountX * 1.08, 0.26, mountZ * 1.08);
    droneGroup.add(navLed);
    if (!isFront) strobeMeshes.push(navLed);

    // Motors
    if (hasMotors) {
      const motorColor =
        motorComp?.id === 'motor-3508'
          ? 0xd97706
          : motorComp?.id === 'motor-2306'
          ? 0x2563eb
          : 0xb91c1c;

      const bellMat = new THREE.MeshStandardMaterial({
        color: motorColor,
        metalness: 0.92,
        roughness: 0.14,
      });

      // Lower motor base stator ring
      const motorBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.30, 0.10, 24),
        darkAlloyMat
      );
      motorBase.position.set(mountX, 0.35, mountZ);
      droneGroup.add(motorBase);

      // Visible copper stator windings ring
      const statorCoil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.25, 0.12, 24),
        copperMat
      );
      statorCoil.position.set(mountX, 0.44, mountZ);
      droneGroup.add(statorCoil);

      // Upper anodized motor bell
      const motorBell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.29, 0.22, 24),
        bellMat
      );
      motorBell.position.set(mountX, 0.56, mountZ);
      motorBell.castShadow = true;
      droneGroup.add(motorBell);

      // Stepped CNC cooling top cap
      const motorCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.26, 0.06, 24),
        darkAlloyMat
      );
      motorCap.position.set(mountX, 0.70, mountZ);
      droneGroup.add(motorCap);

      // Threaded Titanium Motor Shaft
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.18, 16),
        screwMat
      );
      shaft.position.set(mountX, 0.80, mountZ);
      droneGroup.add(shaft);

      // Swept Airfoil Propellers + Motion Blur Disc
      if (hasProps) {
        const propGroup = new THREE.Group();
        propGroup.position.set(mountX, 0.86, mountZ);

        const propHexStr =
          propComp?.id === 'prop-7x3'
            ? '#06b6d4'
            : propComp?.id === 'prop-tri5'
            ? '#ec4899'
            : '#84cc16';
        const propColor =
          propComp?.id === 'prop-7x3'
            ? 0x06b6d4
            : propComp?.id === 'prop-tri5'
            ? 0xec4899
            : 0x84cc16;

        const bladeMat = new THREE.MeshStandardMaterial({
          color: propColor,
          metalness: 0.32,
          roughness: 0.22,
          transparent: true,
          opacity: 0.96,
        });

        const bladeCount = propComp?.blades || (propComp?.id === 'prop-tri5' ? 3 : 2);
        const bladeLen = propComp?.id === 'prop-7x3' ? 1.15 : 0.88;
        const bladeGeo = createAirfoilBladeGeometry(bladeLen);

        // Central prop hub
        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.12, 0.07, 16),
          bladeMat
        );
        propGroup.add(hub);

        // Swept airfoil blades
        const spinDir = idx % 2 === 0 ? 1 : -1;
        for (let b = 0; b < bladeCount; b++) {
          const bAngle = (b * (Math.PI * 2)) / bladeCount;
          const bladePivot = new THREE.Group();
          bladePivot.rotation.y = bAngle;

          const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
          bladeMesh.position.x = bladeLen * 0.52;
          bladeMesh.rotation.x = spinDir * 0.24; // Realistic aerodynamic pitch angle
          bladeMesh.castShadow = true;
          bladePivot.add(bladeMesh);

          propGroup.add(bladePivot);
        }

        // Anodized M5 Nylock Prop Nut
        const nut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.075, 0.07, 6),
          standoffMat
        );
        nut.position.y = 0.06;
        propGroup.add(nut);

        droneGroup.add(propGroup);
        propMeshes.push(propGroup);

        // High-RPM Translucent Motion Blur Disc
        const discRadius = bladeLen * 1.04;
        const discGeo = new THREE.CircleGeometry(discRadius, 36);
        const discMat = new THREE.MeshBasicMaterial({
          map: createRotorDiscTexture(propHexStr),
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const discMesh = new THREE.Mesh(discGeo, discMat);
        discMesh.rotation.x = -Math.PI / 2;
        discMesh.position.set(mountX, 0.87, mountZ);
        droneGroup.add(discMesh);
        propDiscs.push(discMesh);
      }
    }
  });

  // 3. LiPo Battery Pack (Underneath Chassis with XT60, Balance Lead & Kevlar Strap)
  if (batteryComp) {
    const batGroup = new THREE.Group();
    batGroup.position.set(0, 0.06, -0.05);

    const batBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.26, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.35, roughness: 0.45 })
    );
    batBody.castShadow = true;
    batGroup.add(batBody);

    // Battery brand wrap label
    const labelWrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.70, 0.16, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.2 })
    );
    batGroup.add(labelWrap);

    // Kevlar Velcro Battery Strap
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.73, 0.29, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 })
    );
    strap.position.z = 0.05;
    batGroup.add(strap);

    // Yellow XT60 Power Connector & Red/Black Leads
    const xt60 = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.10, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })
    );
    xt60.position.set(0.22, 0.12, -0.45);
    batGroup.add(xt60);

    // White JST-XH Balance Plug
    const jst = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.05, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    jst.position.set(-0.22, 0.10, -0.45);
    batGroup.add(jst);

    droneGroup.add(batGroup);
  }

  // 4. Flight Controller Stack (Silicone Dampeners + PCB + STM32 MCU + USB-C + Telemetry LED)
  if (fcComp) {
    const fcGroup = new THREE.Group();
    fcGroup.position.set(0, 0.58, 0);

    // 4 Silicone Vibration-Dampening Grommets
    [
      [0.21, 0.21],
      [-0.21, 0.21],
      [0.21, -0.21],
      [-0.21, -0.21],
    ].forEach(([gx, gz]) => {
      const grommet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.6 })
      );
      grommet.position.set(gx, -0.02, gz);
      fcGroup.add(grommet);
    });

    // FC PCB
    const fcPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.05, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, metalness: 0.45, roughness: 0.30 })
    );
    fcPcb.castShadow = true;
    fcGroup.add(fcPcb);

    // Central STM32 Processor IC
    const mcu = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), darkAlloyMat);
    mcu.position.y = 0.04;
    fcGroup.add(mcu);

    // Silver USB-C Port
    const usbPort = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.05, 0.08),
      screwMat
    );
    usbPort.position.set(0.24, 0.02, 0);
    fcGroup.add(usbPort);

    // FC Status LED
    const fcLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff })
    );
    fcLed.position.set(-0.18, 0.045, 0.18);
    fcGroup.add(fcLed);

    droneGroup.add(fcGroup);
  }

  // 5. Front FPV / Gimbal Camera with Aluminum Housing & Anti-Reflective Glass Lens
  if (camComp) {
    const camGroup = new THREE.Group();
    camGroup.position.set(0, 0.38, 0.68);
    camGroup.rotation.x = -0.22;

    const camHousing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.24), darkAlloyMat);
    camHousing.castShadow = true;
    camGroup.add(camHousing);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.11, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.92, roughness: 0.16 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.14;
    camGroup.add(barrel);

    // Optical glass lens element with glossy reflection
    const glassLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.03, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x002233,
        metalness: 0.98,
        roughness: 0.04,
      })
    );
    glassLens.rotation.x = Math.PI / 2;
    glassLens.position.z = 0.20;
    camGroup.add(glassLens);

    droneGroup.add(camGroup);
  }

  // 6. Rear VTX Pagoda / Lollipop Antenna
  const antGroup = new THREE.Group();
  antGroup.position.set(0, 0.56, -0.62);
  antGroup.rotation.x = -0.35;

  const antStalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10),
    darkAlloyMat
  );
  antStalk.position.y = 0.20;
  antGroup.add(antStalk);

  const antCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.3 })
  );
  antCap.position.y = 0.42;
  antGroup.add(antCap);
  droneGroup.add(antGroup);

  // 7. GPS Mast / LiDAR Sensor Dome
  if (sensorComp) {
    const gpsGroup = new THREE.Group();
    gpsGroup.position.set(-0.22, 0.56, -0.25);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.32, 10),
      carbonMat
    );
    mast.position.y = 0.16;
    gpsGroup.add(mast);

    const dome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.20, 0.09, 24),
      darkAlloyMat
    );
    dome.position.y = 0.34;
    dome.castShadow = true;
    gpsGroup.add(dome);

    const gpsRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24),
      standoffMat
    );
    gpsRing.position.y = 0.31;
    gpsGroup.add(gpsRing);

    droneGroup.add(gpsGroup);
  }

  // 8. Tubular Carbon Landing Gear Skids with Struts & Rubber End-Caps
  const skidOffsets = [0.46, -0.46];
  skidOffsets.forEach((xPos) => {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 1.38, 12),
      carbonMat
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.set(xPos, -0.05, 0);
    rail.castShadow = true;
    droneGroup.add(rail);

    [-0.38, 0.38].forEach((zPos) => {
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.30, 10),
        darkAlloyMat
      );
      strut.position.set(xPos * 0.85, 0.08, zPos);
      strut.rotation.z = xPos > 0 ? -0.35 : 0.35;
      droneGroup.add(strut);
    });
  });

  return { droneGroup, propMeshes, propDiscs, strobeMeshes };
}
