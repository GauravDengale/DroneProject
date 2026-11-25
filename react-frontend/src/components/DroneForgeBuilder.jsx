import React, { useState, useMemo } from 'react';
import DroneForgeCanvas from './DroneForgeCanvas';
import { COMPONENT_CATALOG } from '../data/droneForgeData';
import {
  Layers,
  Wind,
  Box,
  Battery,
  Cpu,
  Eye,
  Camera,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  ArrowUpRight,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Sliders,
  Gauge,
} from 'lucide-react';

const CATEGORIES = [
  { id: 'motors', label: 'Motors', icon: Cpu, color: '#00f0ff' },
  { id: 'propellers', label: 'Propellers', icon: Wind, color: '#10b981' },
  { id: 'frames', label: 'Frames', icon: Box, color: '#a855f7' },
  { id: 'power', label: 'Power', icon: Battery, color: '#f59e0b' },
  { id: 'electronics', label: 'Electronics', icon: Cpu, color: '#ef4444' },
  { id: 'sensors', label: 'Sensors', icon: Eye, color: '#38bdf8' },
  { id: 'cameras', label: 'Cameras', icon: Camera, color: '#ec4899' },
  { id: 'accessories', label: 'Accessories', icon: Sparkles, color: '#14b8a6' },
];

export default function DroneForgeBuilder({
  installedComponents,
  setInstalledComponents,
  onProceedToSimulate,
}) {
  const [activeCategory, setActiveCategory] = useState('motors');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [toastNotification, setToastNotification] = useState(null);

  const triggerToast = (msg) => {
    setToastNotification(msg);
    setTimeout(() => {
      setToastNotification((prev) => (prev?.id === msg.id ? null : prev));
    }, 2200);
  };

  // Helper getters
  const hasFrame = installedComponents.some((c) => c.category === 'frames');
  const frameComp = installedComponents.find((c) => c.category === 'frames');
  const hasMotors = installedComponents.some((c) => c.category === 'motors');
  const motorComp = installedComponents.find((c) => c.category === 'motors');
  const hasProps = installedComponents.some((c) => c.category === 'propellers');
  const propComp = installedComponents.find((c) => c.category === 'propellers');
  const hasBattery = installedComponents.some((c) => c.category === 'power');
  const batteryComp = installedComponents.find((c) => c.category === 'power');
  const hasFC = installedComponents.some((c) => c.category === 'electronics');
  const fcComp = installedComponents.find((c) => c.category === 'electronics');

  // Add Component Handler
  const handleAddComponent = (item) => {
    triggerToast({ id: Date.now(), name: item.name, action: 'Mounted' });

    // If Frame: replace existing frame
    if (item.category === 'frames') {
      setInstalledComponents((prev) => [
        ...prev.filter((c) => c.category !== 'frames'),
        { ...item, instanceId: `${item.id}-${Date.now()}` },
      ]);
      return;
    }

    // If Motors: adding motor adds 4 motors (or updates existing motor set)
    if (item.category === 'motors') {
      setInstalledComponents((prev) => {
        const withoutMotors = prev.filter((c) => c.category !== 'motors');
        const fourMotors = Array.from({ length: 4 }).map((_, i) => ({
          ...item,
          name: `${item.name}`,
          instanceId: `${item.id}-${i}-${Date.now()}`,
        }));
        return [...withoutMotors, ...fourMotors];
      });
      return;
    }

    // If Propellers: mounts 4 propellers
    if (item.category === 'propellers') {
      setInstalledComponents((prev) => {
        const withoutProps = prev.filter((c) => c.category !== 'propellers');
        const fourProps = Array.from({ length: 4 }).map((_, i) => ({
          ...item,
          name: `${item.name}`,
          instanceId: `${item.id}-${i}-${Date.now()}`,
        }));
        return [...withoutProps, ...fourProps];
      });
      return;
    }

    // If Battery: single main battery
    if (item.category === 'power') {
      setInstalledComponents((prev) => [
        ...prev.filter((c) => c.category !== 'power'),
        { ...item, instanceId: `${item.id}-${Date.now()}` },
      ]);
      return;
    }

    // If FC / Electronics: single FC, or add buzzer/rx
    if (item.id.startsWith('fc-')) {
      setInstalledComponents((prev) => [
        ...prev.filter((c) => !c.id.startsWith('fc-')),
        { ...item, instanceId: `${item.id}-${Date.now()}` },
      ]);
      return;
    }

    // General add
    setInstalledComponents((prev) => [
      ...prev,
      { ...item, instanceId: `${item.id}-${Date.now()}` },
    ]);
  };

  // Remove Component Handler
  const handleRemoveComponent = (instanceId) => {
    const comp = installedComponents.find((c) => c.instanceId === instanceId);
    triggerToast({ id: Date.now(), name: comp?.name || 'Component', action: 'Removed' });
    setInstalledComponents((prev) => prev.filter((c) => c.instanceId !== instanceId));
  };

  // Clear All
  const handleClearAll = () => {
    triggerToast({ id: Date.now(), name: 'All Components', action: 'Cleared' });
    setInstalledComponents([]);
  };

  // Quick Preset Builder (matches Black Book complete build)
  const handleLoadDemoBuild = () => {
    triggerToast({ id: Date.now(), name: 'Complete Drone Build', action: 'Loaded Preset' });
    const frame = COMPONENT_CATALOG.frames[0]; // X-Frame 250 (120g)
    const motor = COMPONENT_CATALOG.motors[0]; // Motor 2212 (45g * 4 = 180g)
    const prop = COMPONENT_CATALOG.propellers[0]; // Propeller 5x4 (8g * 4 = 32g)
    const bat = COMPONENT_CATALOG.power[1]; // 4S 1500mAh LiPo (180g)
    const fc = COMPONENT_CATALOG.electronics[0]; // Flight Controller F4 (8g)

    const fullBuild = [
      { ...frame, instanceId: `frame-${Date.now()}` },
      ...Array.from({ length: 4 }).map((_, i) => ({ ...motor, instanceId: `motor-${i}-${Date.now()}` })),
      ...Array.from({ length: 4 }).map((_, i) => ({ ...prop, instanceId: `prop-${i}-${Date.now()}` })),
      { ...bat, instanceId: `bat-${Date.now()}` },
      { ...fc, instanceId: `fc-${Date.now()}` },
    ];
    setInstalledComponents(fullBuild);
  };

  // Physics & Performance Metrics Calculations (First-Principles Aerodynamics)
  const metrics = useMemo(() => {
    const totalWeight = installedComponents.reduce((acc, c) => acc + (c.weight || 0), 0);

    // Motor Thrust: Electric motors produce 0 thrust without battery voltage (0V power)
    // and produce 0 aerodynamic lift without propellers.
    const motorList = installedComponents.filter((c) => c.category === 'motors');
    const rawMotorThrust = motorList.reduce((acc, m) => acc + (m.thrust || 0), 0);
    const hasBatteryPower = hasBattery && !!batteryComp;
    const hasPropellers = hasProps && installedComponents.filter((c) => c.category === 'propellers').length >= 4;
    const totalThrust = (hasBatteryPower && hasPropellers) ? rawMotorThrust : 0;
    const numMotors = Math.max(motorList.length, 1);

    // Thrust to weight ratio
    let twr = 0;
    if (totalWeight > 0 && totalThrust > 0) {
      twr = totalThrust / totalWeight;
    }

    // 1. Aerodynamic Maximum Speed (Propeller Pitch Speed & Aerodynamic Drag Balance)
    let maxSpeed = 0;
    if (twr > 1.0 && motorComp && propComp && batteryComp) {
      const kv = motorComp.kv || 1400;
      const batteryVoltage = batteryComp.voltage || 14.8;
      const propPitch = parseFloat(propComp.pitch) || 4.0; // inches

      // Loaded RPM under nominal voltage sag (~82% of no-load RPM)
      const rpm = kv * batteryVoltage * 0.82;

      // Theoretical Propeller Pitch Velocity: V_pitch = (RPM * Pitch * 0.0254 / 60) * 3.6 km/h
      const pitchSpeedKmh = (rpm * propPitch * 0.0254 / 60) * 3.6;

      // Maximum Forward Thrust at 45 degree tilt: F_fwd = T_total * sin(45°) (in Newtons)
      const forwardThrustN = (totalThrust / 1000) * 9.81 * Math.sin(Math.PI / 4);

      // Aerodynamic Drag Model: F_drag = 0.5 * rho * Cd * A * v^2
      // Reference frontal area derived from frame wheelbase (meters)
      const frameWheelbaseM = (frameComp?.size ? parseFloat(frameComp.size) : 250) / 1000;
      const frontalArea = 0.10 * Math.pow(frameWheelbaseM, 2) + 0.010; // m^2
      const cd = 1.15; // Bluff body quad drag coefficient
      const rho = 1.225; // Air density kg/m^3

      // Drag-limited terminal velocity (km/h)
      const dragLimitedSpeedKmh = Math.sqrt((2 * forwardThrustN) / Math.max(rho * cd * frontalArea, 0.005)) * 3.6;

      // True top speed is bounded by prop pitch speed and aerodynamic drag
      maxSpeed = Math.round(Math.min(pitchSpeedKmh * 0.90, dragLimitedSpeedKmh));
    } else if (twr > 1.0) {
      maxSpeed = Math.round(Math.sqrt((twr - 1) * 9.81 / 0.04) * 3.6 * 0.85);
    }

    // 2. Momentum / Actuator Disk Theory Hover Power & Flight Time
    let flightTime = 0;
    let hoverWatts = 0;
    if (batteryComp && totalWeight > 0 && totalThrust > 0) {
      if (twr < 1.0) {
        flightTime = 0;
      } else {
        const propDiameterInches = parseFloat(propComp?.diameter) || 5.0;
        const propRadiusM = (propDiameterInches * 0.0254) / 2;
        const diskArea = Math.PI * Math.pow(propRadiusM, 2); // m^2 per rotor
        const rho = 1.225; // kg/m^3

        // Hover thrust required per rotor (in Newtons)
        const hoverThrustPerRotorN = ((totalWeight / 1000) * 9.81) / numMotors;

        // Ideal Induced Velocity from Actuator Disk Theory: v_i = sqrt(T / (2 * rho * A))
        const inducedVelocity = Math.sqrt(hoverThrustPerRotorN / Math.max(2 * rho * diskArea, 0.001));

        // Ideal induced aerodynamic power: P_induced = T * v_i
        const idealInducedPower = hoverThrustPerRotorN * inducedVelocity;

        // Figure of Merit (FM) accounts for profile drag, tip losses, and swirl
        const isTriBlade = propComp?.blades === 3;
        const figureOfMerit = isTriBlade ? 0.64 : 0.70;

        // Actual aerodynamic power per rotor
        const actualAeroPowerPerRotor = idealInducedPower / figureOfMerit;

        // Electrical motor/ESC efficiency (~78%)
        const motorEfficiency = 0.78;
        const electricalPowerPerMotor = actualAeroPowerPerRotor / motorEfficiency;

        // Total hover power: motors + avionics base load (FC, receiver, video ~5W)
        hoverWatts = (numMotors * electricalPowerPerMotor) + 5.0;

        // Battery Usable Energy (Safe 80% Depth of Discharge for LiPo health)
        const batteryCapacityAh = (batteryComp.capacity || 1500) / 1000;
        const batteryNominalVoltage = batteryComp.voltage || 14.8;
        const totalEnergyWh = batteryCapacityAh * batteryNominalVoltage;
        const usableEnergyWh = totalEnergyWh * 0.80; // 80% DOD

        // Flight Endurance in Minutes = (Wh / W) * 60
        flightTime = (usableEnergyWh / Math.max(hoverWatts, 10.0)) * 60;
        flightTime = Math.max(Math.round(flightTime * 10) / 10, 0); // 1 decimal precision
      }
    }

    // 5 Essential Quadcopter Subsystems (each 20%):
    // 1. Frame: Structural airframe
    // 2. Motors: 4 brushless motors
    // 3. Propellers: 4 aerodynamic rotors
    // 4. Battery: DC chemical power source
    // 5. Flight Controller: Avionics & closed-loop PID stabilization
    let progress = 0;
    if (hasFrame) progress += 20;
    if (hasMotors) progress += 20;
    if (hasProps) progress += 20;
    if (hasBattery) progress += 20;
    if (hasFC) progress += 20;

    let twrDisplay = 'N/A';
    if (!hasBattery && totalWeight > 0) {
      twrDisplay = '0.0:1 (No Battery)';
    } else if (!hasProps && totalWeight > 0) {
      twrDisplay = '0.0:1 (No Props)';
    } else if (twr > 0) {
      twrDisplay = `${twr.toFixed(1)}:1`;
    }

    let flightTimeDisplay = 'N/A';
    if (!hasBattery && totalWeight > 0) {
      flightTimeDisplay = '0 min (No Battery)';
    } else if (!hasProps && totalWeight > 0) {
      flightTimeDisplay = '0 min (No Props)';
    } else if (flightTime > 0) {
      flightTimeDisplay = `${flightTime} min`;
    } else if (twr < 1.0 && totalWeight > 0) {
      flightTimeDisplay = '0 min (Cannot Lift)';
    }

    return {
      totalWeight,
      totalThrust,
      hoverWatts: hoverWatts > 0 ? `${Math.round(hoverWatts)}W` : 'N/A',
      twr: twrDisplay,
      maxSpeed: maxSpeed > 0 ? `${maxSpeed} km/h` : 'N/A',
      flightTime: flightTimeDisplay,
      progress,
      isComplete: progress === 100,
    };
  }, [installedComponents, hasFrame, hasMotors, hasProps, hasBattery, hasFC, batteryComp, motorComp, propComp, frameComp]);

  // Suggestions dynamic logic matching Figures 7.1-7.5
  const suggestions = useMemo(() => {
    if (!hasFrame) {
      return [
        { type: 'warn', text: 'Add a frame to start your build' },
        { type: 'warn', text: 'Add motors for propulsion' },
        { type: 'pending', text: 'Add a battery for power' },
        { type: 'pending', text: 'Add a flight controller' },
      ];
    }
    if (!hasMotors) {
      return [
        { type: 'warn', text: 'Add motors for propulsion' },
        { type: 'pending', text: 'Add a battery for power' },
        { type: 'pending', text: 'Add a flight controller' },
      ];
    }
    if (!hasProps) {
      return [
        { type: 'pending', text: 'Add a battery for power' },
        { type: 'pending', text: 'Add a flight controller' },
        { type: 'warn', text: "Don't forget the propellers!" },
        { type: 'pending', text: 'Add 4 more propeller(s)' },
      ];
    }
    if (!hasBattery || !hasFC) {
      const items = [];
      if (!hasBattery) items.push({ type: 'pending', text: 'Add a battery for power' });
      if (!hasFC) items.push({ type: 'pending', text: 'Add a flight controller' });
      return items;
    }
    return [{ type: 'success', text: 'Looking good! Ready to simulate.' }];
  }, [hasFrame, hasMotors, hasProps, hasBattery, hasFC]);

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: `${leftCollapsed ? '52px' : '320px'} 1fr ${rightCollapsed ? '52px' : '340px'}`,
      transition: 'grid-template-columns 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
      height: 'calc(100vh - 61px)',
      background: '#070a12',
      color: '#f1f5f9',
      overflow: 'hidden',
    }}>
      {/* ================= LEFT PANEL: COMPONENTS ================= */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        background: '#0a0f1d',
        borderRight: '1px solid #162032',
        overflow: 'hidden',
      }}>
        {leftCollapsed ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '16px 0',
            gap: '10px',
            height: '100%',
          }}>
            <button
              onClick={() => setLeftCollapsed(false)}
              style={{
                background: 'rgba(26, 229, 190, 0.1)',
                border: '1px solid rgba(26, 229, 190, 0.3)',
                borderRadius: '8px',
                padding: '8px',
                color: '#1ae5be',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Expand Components Panel"
            >
              <ChevronRight size={18} />
            </button>

            <div style={{ width: '32px', height: '1px', background: '#162032', margin: '4px 0' }} />

            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setLeftCollapsed(false);
                  }}
                  style={{
                    background: isActive ? 'rgba(26, 229, 190, 0.15)' : 'transparent',
                    border: isActive ? '1px solid #1ae5be' : '1px solid transparent',
                    borderRadius: '8px',
                    padding: '8px',
                    color: isActive ? '#1ae5be' : '#64748b',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.15s ease',
                  }}
                  title={cat.label}
                >
                  <Icon size={18} />
                </button>
              );
            })}

            <div style={{ marginTop: 'auto', marginBottom: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{
                fontSize: '0.68rem',
                fontFamily: 'monospace',
                fontWeight: 700,
                color: '#1ae5be',
                background: 'rgba(26, 229, 190, 0.12)',
                border: '1px solid rgba(26, 229, 190, 0.25)',
                padding: '3px 6px',
                borderRadius: '6px',
              }}>
                {installedComponents.length}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Panel Header */}
            <div style={{
              padding: '18px 20px 14px',
              borderBottom: '1px solid #162032',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc', margin: 0 }}>
                  Components
                </h2>
                <p style={{ fontSize: '0.74rem', color: '#94a3b8', margin: 0 }}>
                  Click or drag to assemble
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {installedComponents.length === 0 && (
                  <button
                    onClick={handleLoadDemoBuild}
                    style={{
                      fontSize: '0.72rem',
                      color: '#1ae5be',
                      background: 'rgba(26, 229, 190, 0.1)',
                      border: '1px solid rgba(26, 229, 190, 0.3)',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                    }}
                    title="Load completed drone configuration from report"
                  >
                    + Quick Load
                  </button>
                )}
                <button
                  onClick={() => setLeftCollapsed(true)}
                  style={{
                    background: 'transparent',
                    border: '1px solid #1e293b',
                    borderRadius: '6px',
                    padding: '4px 6px',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="Collapse Components Panel"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            </div>

        {/* Category Pills (Motors, Propellers, Frames, Power, Electronics, Sensors, Cameras, Accessories) */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
          padding: '14px 16px',
          borderBottom: '1px solid #162032',
          background: '#070a14',
        }}>
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  border: isActive ? '1px solid #1ae5be' : '1px solid #1e293b',
                  background: isActive ? '#1ae5be' : 'rgba(255, 255, 255, 0.03)',
                  color: isActive ? '#070a12' : '#94a3b8',
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Component Cards List */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}>
          {(COMPONENT_CATALOG[activeCategory] || []).map((item) => {
            const catInfo = CATEGORIES.find((c) => c.id === activeCategory);
            const Icon = catInfo?.icon || Box;

            return (
              <div
                key={item.id}
                onClick={() => handleAddComponent(item)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 14px',
                  background: '#0d1526',
                  borderRadius: '12px',
                  border: '1px solid #1a253a',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                  position: 'relative',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#1ae5be';
                  e.currentTarget.style.background = '#111b30';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#1a253a';
                  e.currentTarget.style.background = '#0d1526';
                }}
              >
                {/* Category Color Icon Circle */}
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: 'rgba(26, 229, 190, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: catInfo?.color || '#1ae5be',
                  flexShrink: 0,
                }}>
                  <Icon size={18} />
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                  }}>
                    <h4 style={{
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      color: '#f1f5f9',
                      margin: 0,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {item.name}
                    </h4>
                  </div>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginTop: '4px',
                  }}>
                    <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                      {item.weight}g
                    </span>
                    {item.thrust && (
                      <span style={{
                        fontSize: '0.68rem',
                        color: '#10b981',
                        background: 'rgba(16, 185, 129, 0.12)',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        fontWeight: 600,
                      }}>
                        {item.thrust}g thrust
                      </span>
                    )}
                    {item.size && (
                      <span style={{
                        fontSize: '0.68rem',
                        color: '#a855f7',
                        background: 'rgba(168, 85, 247, 0.12)',
                        padding: '1px 6px',
                        borderRadius: '4px',
                      }}>
                        {item.size}
                      </span>
                    )}
                    {item.capacity && (
                      <span style={{
                        fontSize: '0.68rem',
                        color: '#f59e0b',
                        background: 'rgba(245, 158, 11, 0.12)',
                        padding: '1px 6px',
                        borderRadius: '4px',
                      }}>
                        {item.voltage}V
                      </span>
                    )}
                  </div>
                </div>

                {/* Add indicator */}
                <div style={{
                  color: '#94a3b8',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                }}>
                  + Add
                </div>
              </div>
            );
          })}
        </div>
          </>
        )}
      </div>

      {/* ================= CENTER PANEL: 3D WORKSPACE ================= */}
      <div style={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
        {/* Tactile Component Feedback Toast Badge */}
        {toastNotification && (
          <div style={{
            position: 'absolute',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 30,
            background: 'rgba(7, 12, 24, 0.94)',
            backdropFilter: 'blur(12px)',
            border: '1px solid #10b981',
            boxShadow: '0 8px 32px rgba(16, 185, 129, 0.4)',
            borderRadius: '24px',
            padding: '8px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.82rem',
            fontWeight: 600,
            color: '#f8fafc',
            pointerEvents: 'none',
          }}>
            <CheckCircle2 size={16} style={{ color: '#10b981' }} />
            <span>{toastNotification.action}: <strong style={{ color: '#1ae5be' }}>{toastNotification.name}</strong></span>
          </div>
        )}

        <DroneForgeCanvas
          installedComponents={installedComponents}
          isSimulating={false}
          emptyPrompt="Drag components to build your drone"
        />
      </div>

      {/* ================= RIGHT PANEL: PERFORMANCE ================= */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        background: '#0a0f1d',
        borderLeft: '1px solid #162032',
        overflow: 'hidden',
      }}>
        {rightCollapsed ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '16px 0',
            gap: '16px',
            height: '100%',
          }}>
            <button
              onClick={() => setRightCollapsed(false)}
              style={{
                background: 'rgba(26, 229, 190, 0.1)',
                border: '1px solid rgba(26, 229, 190, 0.3)',
                borderRadius: '8px',
                padding: '8px',
                color: '#1ae5be',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Expand Performance Panel"
            >
              <ChevronLeft size={18} />
            </button>

            <div style={{ width: '32px', height: '1px', background: '#162032', margin: '4px 0' }} />

            <div title={`Total Weight: ${metrics.weight}g`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
              <Layers size={17} style={{ color: '#94a3b8' }} />
              <span style={{ fontSize: '0.64rem', fontFamily: 'monospace', fontWeight: 700, color: '#1ae5be' }}>{metrics.weight}g</span>
            </div>

            <div title={`Thrust-to-Weight: ${metrics.twr}:1`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
              <Gauge size={17} style={{ color: '#00f0ff' }} />
              <span style={{ fontSize: '0.64rem', fontFamily: 'monospace', fontWeight: 700, color: '#00f0ff' }}>{metrics.twr}x</span>
            </div>

            <div title={`Est Flight Time: ${metrics.flightTime} min`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
              <Battery size={17} style={{ color: '#f59e0b' }} />
              <span style={{ fontSize: '0.64rem', fontFamily: 'monospace', fontWeight: 700, color: '#f59e0b' }}>{metrics.flightTime}m</span>
            </div>
          </div>
        ) : (
          <>
            {/* Panel Header */}
            <div style={{
              padding: '18px 20px 14px',
              borderBottom: '1px solid #162032',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc', margin: 0 }}>
                Performance
              </h2>
              <button
                onClick={() => setRightCollapsed(true)}
                style={{
                  background: 'transparent',
                  border: '1px solid #1e293b',
                  borderRadius: '6px',
                  padding: '4px 6px',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Collapse Performance Panel"
              >
                <ChevronRight size={16} />
              </button>
            </div>

        {/* Build Progress & Metrics */}
        <div style={{
          padding: '18px 20px',
          borderBottom: '1px solid #162032',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}>
          {/* Build Progress Bar */}
          <div>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '8px',
            }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1' }}>
                Build Progress
              </span>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1ae5be', fontFamily: 'monospace' }}>
                {metrics.progress}%
              </span>
            </div>
            <div style={{
              height: '6px',
              width: '100%',
              background: '#131d30',
              borderRadius: '3px',
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: `${metrics.progress}%`,
                background: '#1ae5be',
                transition: 'width 0.3s ease',
                boxShadow: '0 0 10px rgba(26, 229, 190, 0.5)',
              }} />
            </div>
          </div>

          {/* Key Stat Rows (Total Weight, Flight Time, Max Speed, Thrust/Weight) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Total Weight */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.82rem',
            }}>
              <span style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Box size={14} /> Total Weight
              </span>
              <span style={{
                fontWeight: 600,
                color: metrics.totalWeight > 500 ? '#f59e0b' : metrics.totalWeight > 0 ? '#10b981' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                {metrics.totalWeight}g
                {metrics.totalWeight > 500 ? (
                  <AlertTriangle size={13} style={{ color: '#f59e0b' }} />
                ) : metrics.totalWeight > 0 ? (
                  <TrendingUp size={13} />
                ) : null}
              </span>
            </div>

            {/* Flight Time */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.82rem',
            }}>
              <span style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Battery size={14} /> Flight Time
              </span>
              <span style={{
                fontWeight: 600,
                color: metrics.flightTime.includes('Cannot') ? '#ef4444' : metrics.flightTime !== 'N/A' ? '#10b981' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                {metrics.flightTime}
                {metrics.flightTime.includes('Cannot') ? (
                  <AlertTriangle size={13} style={{ color: '#ef4444' }} />
                ) : metrics.flightTime !== 'N/A' ? (
                  <TrendingUp size={13} style={{ color: '#10b981' }} />
                ) : null}
              </span>
            </div>

            {/* Hover Power */}
            {metrics.hoverWatts !== 'N/A' && (
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.82rem',
              }}>
                <span style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sparkles size={14} style={{ color: '#38bdf8' }} /> Hover Power
                </span>
                <span style={{
                  fontWeight: 600,
                  fontFamily: 'monospace',
                  color: '#38bdf8',
                }}>
                  {metrics.hoverWatts}
                </span>
              </div>
            )}

            {/* Max Speed */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.82rem',
            }}>
              <span style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Wind size={14} /> Max Speed
              </span>
              <span style={{
                fontWeight: 600,
                color: metrics.maxSpeed !== 'N/A' ? '#10b981' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                {metrics.maxSpeed}
                {metrics.maxSpeed !== 'N/A' && <ArrowUpRight size={14} />}
              </span>
            </div>

            {/* Thrust/Weight */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.82rem',
            }}>
              <span style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Cpu size={14} /> Thrust/Weight
              </span>
              <span style={{
                fontWeight: 600,
                color: metrics.twr !== 'N/A' ? '#10b981' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                {metrics.twr}
                {metrics.twr !== 'N/A' && <ArrowUpRight size={14} />}
              </span>
            </div>
          </div>
        </div>

        {/* Installed Components List */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '14px 20px',
          borderBottom: '1px solid #162032',
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
          }}>
            <h3 style={{
              fontSize: '0.78rem',
              fontWeight: 700,
              letterSpacing: '0.5px',
              color: '#cbd5e1',
              textTransform: 'uppercase',
              margin: 0,
            }}>
              Components ({installedComponents.length})
            </h3>
            {installedComponents.length > 0 && (
              <button
                onClick={handleClearAll}
                style={{
                  fontSize: '0.7rem',
                  color: '#ef4444',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Clear
              </button>
            )}
          </div>

          {installedComponents.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: '#64748b', fontStyle: 'italic', margin: 0 }}>
              No components added
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {installedComponents.map((comp) => {
                const catInfo = CATEGORIES.find((c) => c.id === comp.category);
                const Icon = catInfo?.icon || Box;

                return (
                  <div
                    key={comp.instanceId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      background: '#0d1526',
                      border: '1px solid #192336',
                      fontSize: '0.78rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <Icon size={14} style={{ color: catInfo?.color || '#1ae5be', flexShrink: 0 }} />
                      <span style={{
                        color: '#e2e8f0',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}>
                        {comp.name}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: '#64748b', fontSize: '0.72rem' }}>
                        {comp.weight}g
                      </span>
                      <button
                        onClick={() => handleRemoveComponent(comp.instanceId)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          padding: '2px',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                        onMouseLeave={(e) => (e.currentTarget.style.color = '#64748b')}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Dynamic Suggestions Panel (Section 7.5.2 & Figure 7.1-7.5) */}
        <div style={{ padding: '16px 20px', background: '#070a14' }}>
          <h3 style={{
            fontSize: '0.76rem',
            fontWeight: 700,
            letterSpacing: '0.5px',
            color: '#94a3b8',
            textTransform: 'uppercase',
            marginBottom: '10px',
          }}>
            Suggestions
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {suggestions.map((sug, i) => {
              if (sug.type === 'success') {
                return (
                  <button
                    key={i}
                    onClick={onProceedToSimulate}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'rgba(16, 185, 129, 0.15)',
                      border: '1px solid #10b981',
                      color: '#10b981',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(16, 185, 129, 0.25)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(16, 185, 129, 0.15)';
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <CheckCircle2 size={16} />
                      {sug.text}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                );
              }

              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.78rem',
                    color: sug.type === 'warn' ? '#f59e0b' : '#64748b',
                  }}
                >
                  {sug.type === 'warn' ? (
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                  ) : (
                    <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                  )}
                  <span>{sug.text}</span>
                </div>
              );
            })}
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  );
}
