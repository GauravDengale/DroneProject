// DroneForge Component & Test Specifications from Black Book Chapter 7
export const COMPONENT_CATALOG = {
  frames: [
    { id: 'frame-x250', name: 'X-Frame 250', category: 'frames', weight: 120, size: '250mm', material: 'Carbon Fiber', icon: 'frame', desc: 'Standard quadcopter X configuration' },
    { id: 'frame-h450', name: 'H-Frame 450', category: 'frames', weight: 180, size: '450mm', material: 'Reinforced Carbon', icon: 'frame-h', desc: 'High-payload H-style endurance chassis' },
    { id: 'frame-r210', name: 'Racing Frame 210', category: 'frames', weight: 95, size: '210mm', material: 'Ultra-light Carbon', icon: 'frame', desc: 'Agile competition racing unibody' },
    { id: 'frame-lr500', name: 'Long Range 500', category: 'frames', weight: 220, size: '500mm', material: 'Carbon Titanium', icon: 'frame-h', desc: 'Extended range heavy payload platform' },
  ],
  motors: [
    { id: 'motor-2212', name: 'Motor 2212', category: 'motors', weight: 45, thrust: 850, kv: 920, power: 180, icon: 'motor', desc: 'Standard reliable 920KV brushless motor' },
    { id: 'motor-2806', name: 'Motor 2806', category: 'motors', weight: 62, thrust: 1200, kv: 1300, power: 340, icon: 'motor', desc: 'High-torque heavy lifter brushless motor' },
    { id: 'motor-2207', name: 'Motor 2207', category: 'motors', weight: 32, thrust: 1050, kv: 2450, power: 290, icon: 'motor', desc: 'High RPM acrobatic racing motor' },
    { id: 'motor-2306', name: 'Motor 2306', category: 'motors', weight: 28, thrust: 980, kv: 2550, power: 260, icon: 'motor', desc: 'Lightweight high-efficiency freestyle motor' },
  ],
  propellers: [
    { id: 'prop-5x4', name: 'Propeller 5x4', category: 'propellers', weight: 8, diameter: '5.0"', pitch: '4.0"', blades: 2, icon: 'prop', desc: 'Twin blade balanced 5 inch propeller' },
    { id: 'prop-7x3', name: 'Propeller 7x3', category: 'propellers', weight: 12, diameter: '7.0"', pitch: '3.0"', blades: 2, icon: 'prop', desc: 'High-efficiency long flight 7 inch prop' },
    { id: 'prop-6x45', name: 'Propeller 6x4.5', category: 'propellers', weight: 10, diameter: '6.0"', pitch: '4.5"', blades: 2, icon: 'prop', desc: 'Heavy lift high thrust aerodynamic prop' },
    { id: 'prop-tri5', name: 'Tri-Blade 5x4x3', category: 'propellers', weight: 11, diameter: '5.0"', pitch: '4.0"', blades: 3, icon: 'prop', desc: 'Triple blade racing propeller with high bite' },
  ],
  power: [
    { id: 'bat-3s1300', name: '3S 1300mAh LiPo', category: 'power', weight: 115, capacity: 1300, voltage: 11.1, cRating: 45, icon: 'battery', desc: 'Lightweight 3-cell pack for agile flight' },
    { id: 'bat-4s1500', name: '4S 1500mAh LiPo', category: 'power', weight: 180, capacity: 1500, voltage: 14.8, cRating: 75, icon: 'battery', desc: 'Industry standard 4-cell freestyle pack' },
    { id: 'bat-6s4500', name: '6S 4500mAh LiPo', category: 'power', weight: 520, capacity: 4500, voltage: 22.2, cRating: 100, icon: 'battery', desc: 'High capacity 6-cell endurance battery' },
    { id: 'bat-4s2200', name: '4S 2200mAh LiPo', category: 'power', weight: 210, capacity: 2200, voltage: 14.8, cRating: 50, icon: 'battery', desc: 'Extended duration balanced mid-size battery' },
  ],
  electronics: [
    { id: 'fc-f4', name: 'Flight Controller F4', category: 'electronics', weight: 8, mcu: 'STM32F405', gyro: 'MPU6000', icon: 'chip', desc: 'F405 processor with low noise gyro' },
    { id: 'fc-f7', name: 'Flight Controller F7', category: 'electronics', weight: 10, mcu: 'STM32F722', gyro: 'Dual Gyro', icon: 'chip', desc: 'High performance F7 processor' },
    { id: 'fc-h7', name: 'Flight Controller H7', category: 'electronics', weight: 11, mcu: 'STM32H743', gyro: 'BMI270', icon: 'chip', desc: 'Flagship 480MHz ultra-speed controller' },
    { id: 'rx-elrs', name: 'RC Receiver 2.4GHz', category: 'electronics', weight: 5, freq: '2.4GHz', protocol: 'ExpressLRS', icon: 'radio', desc: 'Ultra-low latency long range telemetry receiver' },
    { id: 'buzzer-lost', name: 'Lost Drone Buzzer', category: 'electronics', weight: 3, output: '110dB', icon: 'bell', desc: 'Autonomous battery-backed finder beeper' },
  ],
  sensors: [
    { id: 'sens-lidar', name: 'LiDAR Sensor', category: 'sensors', weight: 25, range: '8m', rate: '100Hz', icon: 'radar', desc: 'High precision terrain following rangefinder' },
    { id: 'sens-flow', name: 'Optical Flow Sensor', category: 'sensors', weight: 15, resolution: '35x35', icon: 'eye', desc: 'GPS-denied indoor positional hold camera' },
    { id: 'sens-baro', name: 'Barometer BMP280', category: 'sensors', weight: 4, precision: '±1m', icon: 'compass', desc: 'Atmospheric pressure altitude sensor' },
  ],
  cameras: [
    { id: 'cam-micro', name: 'FPV Camera Micro', category: 'cameras', weight: 8, res: '1200TVL', fov: '160°', icon: 'camera', desc: 'Ultra-low latency analog FPV camera' },
    { id: 'cam-action', name: 'HD Action Cam', category: 'cameras', weight: 65, res: '4K 60fps', eis: 'RockSteady', icon: 'camera', desc: 'Ultra HD stabilized cinematic recording camera' },
    { id: 'cam-thermal', name: 'Thermal Sensor Cam', category: 'cameras', weight: 42, res: '160x120', spec: 'FLIR Lepton', icon: 'camera', desc: 'Longwave infrared thermal inspection sensor' },
  ],
  accessories: [
    { id: 'acc-led', name: 'LED Navigation Strips', category: 'accessories', weight: 12, power: '5V RGB', icon: 'sparkles', desc: 'Programmable multi-color orientation LEDs' },
    { id: 'acc-skids', name: 'Carbon Landing Skids', category: 'accessories', weight: 35, material: '3K Carbon', icon: 'shield', desc: 'High impact absorbed ground clearance skids' },
    { id: 'acc-gps', name: 'GPS Mount Antenna', category: 'accessories', weight: 18, chipset: 'u-blox M8N', icon: 'map-pin', desc: 'High gain GNSS antenna with compass' },
  ],
};

/**
 * Generates the flagship 18-component Long Range 500 default drone build (1021g, 3.8:1 TWR, 25.9 min flight).
 */
export function createDefaultDroneBuild(prefix = Date.now()) {
  const frame = COMPONENT_CATALOG.frames[3]; // Long Range 500 (220g)
  const motor = COMPONENT_CATALOG.motors[3]; // Motor 2306 (28g * 4 = 112g)
  const prop = COMPONENT_CATALOG.propellers[3]; // Tri-Blade 5x4x3 (11g * 4 = 44g)
  const bat = COMPONENT_CATALOG.power[2]; // 6S 4500mAh LiPo (520g)
  const fc = COMPONENT_CATALOG.electronics[0]; // Flight Controller F4 (8g)
  const lidar = COMPONENT_CATALOG.sensors[0]; // LiDAR Sensor (25g)
  const flow = COMPONENT_CATALOG.sensors[1]; // Optical Flow Sensor (15g)
  const baro = COMPONENT_CATALOG.sensors[2]; // Barometer BMP280 (4g)
  const cam = COMPONENT_CATALOG.cameras[0]; // FPV Camera Micro (8g)
  const led = COMPONENT_CATALOG.accessories[0]; // LED Navigation Strips (12g)
  const skids = COMPONENT_CATALOG.accessories[1]; // Carbon Landing Skids (35g)
  const gps = COMPONENT_CATALOG.accessories[2]; // GPS Mount Antenna (18g)

  return [
    { ...frame, instanceId: `frame-${prefix}` },
    ...Array.from({ length: 4 }).map((_, i) => ({ ...motor, instanceId: `motor-${i}-${prefix}` })),
    ...Array.from({ length: 4 }).map((_, i) => ({ ...prop, instanceId: `prop-${i}-${prefix}` })),
    { ...bat, instanceId: `bat-${prefix}` },
    { ...fc, instanceId: `fc-${prefix}` },
    { ...lidar, instanceId: `sens-lidar-${prefix}` },
    { ...flow, instanceId: `sens-flow-${prefix}` },
    { ...baro, instanceId: `sens-baro-${prefix}` },
    { ...cam, instanceId: `cam-${prefix}` },
    { ...led, instanceId: `acc-led-${prefix}` },
    { ...skids, instanceId: `acc-skids-${prefix}` },
    { ...gps, instanceId: `acc-gps-${prefix}` },
  ];
}

export const SIMULATION_TESTS = {
  Basic: [
    {
      id: 'test-hover',
      name: 'Hover Stability',
      duration: '30s',
      durationSec: 30,
      category: 'Basic',
      description: 'Test drone stability during stationary hover',
      metrics: {
        stabilityScore: 98,
        powerEfficiency: 95,
        responseTime: '15ms',
        thrustWeight: '6.7:1',
      },
      recommendation: 'Performance is within optimal parameters. Ready for deployment.',
    },
    {
      id: 'test-ascent',
      name: 'Vertical Ascent',
      duration: '45s',
      durationSec: 45,
      category: 'Basic',
      description: 'Measure climb rate and power consumption',
      metrics: {
        stabilityScore: 96,
        powerEfficiency: 91,
        responseTime: '18ms',
        thrustWeight: '6.7:1',
      },
      recommendation: 'Vertical climb rate verified at 14.2 m/s. Motor thermals stable.',
    },
    {
      id: 'test-yaw',
      name: 'Yaw Rotation',
      duration: '30s',
      durationSec: 30,
      category: 'Basic',
      description: 'Test rotation speed and accuracy',
      metrics: {
        stabilityScore: 99,
        powerEfficiency: 94,
        responseTime: '12ms',
        thrustWeight: '6.7:1',
      },
      recommendation: 'Yaw angular rate 450 deg/sec achieved with zero overshoot.',
    },
  ],
  Advanced: [
    {
      id: 'test-wind',
      name: 'Wind Gust Resistance',
      duration: '40s',
      durationSec: 40,
      category: 'Advanced',
      description: 'Test PID stability in turbulent crosswinds',
      metrics: {
        stabilityScore: 92,
        powerEfficiency: 88,
        responseTime: '20ms',
        thrustWeight: '6.7:1',
      },
      recommendation: 'Attitude maintained within ±3 degrees under 25 km/h gusts.',
    },
    {
      id: 'test-speed',
      name: 'Maximum Speed Dash',
      duration: '60s',
      durationSec: 60,
      category: 'Advanced',
      description: 'High speed velocity and aerodynamic drag test',
      metrics: {
        stabilityScore: 94,
        powerEfficiency: 86,
        responseTime: '16ms',
        thrustWeight: '6.7:1',
      },
      recommendation: 'Terminal velocity reached 104 km/h with laminar airflow profile.',
    },
  ],
  Extreme: [
    {
      id: 'test-flip',
      name: 'Acrobatic Flip',
      duration: '20s',
      durationSec: 20,
      category: 'Extreme',
      description: 'Agility, angular rate and gyro response test',
      metrics: {
        stabilityScore: 91,
        powerEfficiency: 82,
        responseTime: '10ms',
        thrustWeight: '6.7:1',
      },
      recommendation: 'High-G flip recovered in 320ms without motor desync.',
    },
  ],
};
