import * as THREE from 'three';

/**
 * Procedurally generates a 3D Three.js drone model based on installed components.
 * Returns { droneGroup, propMeshes, armCount }
 */
export function buildDrone3DModel(installedComponents = []) {
  const droneGroup = new THREE.Group();
  const propMeshes = [];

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
  let armLength = 1.9;
  if (frameComp.id === 'frame-r210') armLength = 1.5;
  if (frameComp.id === 'frame-lr500') armLength = 2.4;
  if (frameComp.id === 'frame-h450') armLength = 2.1;

  // 1. Central Body Plate (Dark Cyan Carbon Finish)
  const bodyGeo = new THREE.BoxGeometry(1.2, 0.32, 1.2);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x008b8b,
    metalness: 0.7,
    roughness: 0.25,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = 0.32;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  droneGroup.add(bodyMesh);

  // Top plate accent cover
  const topPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.08, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x07111e, metalness: 0.9, roughness: 0.2 })
  );
  topPlate.position.set(0, 0.5, 0);
  droneGroup.add(topPlate);

  // 2. Arms (4 Arms)
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x007a7a,
    metalness: 0.75,
    roughness: 0.3,
  });

  const armAngles = isHFrame
    ? [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]
    : [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

  armAngles.forEach((angle, idx) => {
    const armGeo = new THREE.BoxGeometry(armLength, 0.12, 0.16);
    const armMesh = new THREE.Mesh(armGeo, armMat);
    const xOffset = (Math.cos(angle) * armLength) / 2;
    const zOffset = (Math.sin(angle) * armLength) / 2;

    armMesh.position.set(xOffset, 0.3, zOffset);
    armMesh.rotation.y = -angle;
    armMesh.castShadow = true;
    droneGroup.add(armMesh);

    const mountX = Math.cos(angle) * armLength;
    const mountZ = Math.sin(angle) * armLength;

    // Motors
    if (hasMotors) {
      const motorColor = motorComp?.id === 'motor-3508' ? 0xb45309 : motorComp?.id === 'motor-2306' ? 0x2563eb : 0x8b1c1c;
      const motorGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.44, 20);
      const motorMat = new THREE.MeshStandardMaterial({
        color: motorColor,
        metalness: 0.85,
        roughness: 0.2,
      });
      const motorMesh = new THREE.Mesh(motorGeo, motorMat);
      motorMesh.position.set(mountX, 0.56, mountZ);
      motorMesh.castShadow = true;
      droneGroup.add(motorMesh);

      // Motor shaft
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.95 })
      );
      shaft.position.set(mountX, 0.82, mountZ);
      droneGroup.add(shaft);

      // Propellers
      if (hasProps) {
        const propGroup = new THREE.Group();
        propGroup.position.set(mountX, 0.92, mountZ);

        const propColor = propComp?.id === 'prop-7x3' ? 0x06b6d4 : propComp?.id === 'prop-tri5' ? 0xec4899 : 0x84cc16;
        const bladeMat = new THREE.MeshStandardMaterial({
          color: propColor,
          metalness: 0.3,
          roughness: 0.35,
        });

        const bladeCount = propComp?.blades || (propComp?.id === 'prop-tri5' ? 3 : 2);
        const bladeLen = propComp?.id === 'prop-7x3' ? 1.8 : 1.4;

        for (let b = 0; b < bladeCount; b++) {
          const bAngle = (b * (Math.PI * 2)) / bladeCount;
          const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(bladeLen, 0.03, 0.16), bladeMat);
          bladeMesh.rotation.y = bAngle;
          bladeMesh.castShadow = true;
          propGroup.add(bladeMesh);
        }

        const nut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.08, 12),
          new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9 })
        );
        nut.position.y = 0.04;
        propGroup.add(nut);

        droneGroup.add(propGroup);
        propMeshes.push(propGroup);
      }
    }
  });

  // 3. Battery (Underneath Chassis)
  if (batteryComp) {
    const batGeo = new THREE.BoxGeometry(0.82, 0.3, 0.55);
    const batMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.6 });
    const batMesh = new THREE.Mesh(batGeo, batMat);
    batMesh.position.set(0, 0.08, 0);
    batMesh.castShadow = true;
    droneGroup.add(batMesh);

    // Yellow LiPo warning strap
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.32, 0.57),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })
    );
    strap.position.set(0, 0.08, 0);
    droneGroup.add(strap);
  }

  // 4. Flight Controller (Top PCB with LED)
  if (fcComp) {
    const fcMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.2, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.5, roughness: 0.3 })
    );
    fcMesh.position.set(0, 0.62, 0);
    fcMesh.castShadow = true;
    droneGroup.add(fcMesh);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    led.position.set(0.18, 0.74, 0.18);
    droneGroup.add(led);
  }

  // 5. Front Camera
  if (camComp) {
    const camMount = new THREE.Group();
    camMount.position.set(0, 0.38, 0.65);
    camMount.rotation.x = -0.28;

    const camBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.2, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.3 })
    );
    const camLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x00f0ff, metalness: 0.9, roughness: 0.1 })
    );
    camLens.rotation.x = Math.PI / 2;
    camLens.position.z = 0.13;
    camMount.add(camBody);
    camMount.add(camLens);
    droneGroup.add(camMount);
  }

  // 6. Sensor (LiDAR / GPS Dome)
  if (sensorComp) {
    const sensorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.7 })
    );
    sensorMesh.position.set(0, fcComp ? 0.82 : 0.58, 0);
    droneGroup.add(sensorMesh);
  }

  // 7. Landing Gear Skids
  const skidMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8 });
  const skidL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 1.2), skidMat);
  skidL.position.set(0.44, 0.05, 0);
  const skidR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 1.2), skidMat);
  skidR.position.set(-0.44, 0.05, 0);
  droneGroup.add(skidL);
  droneGroup.add(skidR);

  return { droneGroup, propMeshes };
}
