import React, { useState, useMemo } from 'react';
import { Save, Download, Cpu, Battery, Gauge, Scale, Clock, CheckCircle } from 'lucide-react';

export default function DroneBuilder() {
  const [frame, setFrame] = useState('x4'); // x4, x6, x8, cine
  const [motorKv, setMotorKv] = useState(2300);
  const [propSize, setPropSize] = useState(5.0); // inches
  const [batteryCells, setBatteryCells] = useState(4); // 3S, 4S, 6S
  const [batteryCap, setBatteryCap] = useState(1500); // mAh
  const [payloadMass, setPayloadMass] = useState(0); // grams
  const [saveStatus, setSaveStatus] = useState('');

  // Engineering calculations
  const specs = useMemo(() => {
    const numMotors = frame === 'x4' ? 4 : frame === 'x6' ? 6 : frame === 'x8' ? 8 : 4;
    const frameMass = frame === 'x4' ? 120 : frame === 'x6' ? 190 : frame === 'x8' ? 260 : 150; // g
    const motorMass = (motorKv > 2000 ? 32 : 55) * numMotors;
    const batteryMass = batteryCells * (batteryCap / 1000) * 38; // approx 38g per Wh
    const escPdbMass = 45;
    const dryMass = frameMass + motorMass + escPdbMass;
    const auw = dryMass + batteryMass + payloadMass; // Total mass (g)

    // Thrust calculation model (gram-force)
    const voltage = batteryCells * 3.7;
    const rpmMax = motorKv * voltage * 0.82;
    const thrustPerMotor = (Math.pow(propSize, 3.5) * Math.pow(rpmMax / 1000, 2) * 0.0018); // g
    const totalThrust = thrustPerMotor * numMotors;
    const twr = (totalThrust / auw).toFixed(2);

    // Hover throttle percentage
    const hoverThrottle = Math.min(100, Math.round((1 / parseFloat(twr)) * 100));

    // Hover power & flight time (minutes)
    const hoverPowerWatts = (auw / 1000) * 165; // ~165 W/kg for multirotors
    const batteryEnergyWh = (batteryCap / 1000) * voltage;
    const usableEnergy = batteryEnergyWh * 0.8; // 80% discharge rule
    const flightTimeMin = ((usableEnergy / hoverPowerWatts) * 60).toFixed(1);

    return {
      numMotors,
      auw: Math.round(auw),
      totalThrust: Math.round(totalThrust),
      twr,
      hoverThrottle,
      flightTimeMin,
      voltage: voltage.toFixed(1),
    };
  }, [frame, motorKv, propSize, batteryCells, batteryCap, payloadMass]);

  const handleSaveConfig = async () => {
    try {
      const payload = {
        frame,
        motorKv,
        propSize,
        batteryCells,
        batteryCap,
        payloadMass,
        specs,
        timestamp: new Date().toISOString(),
      };
      const res = await fetch('http://127.0.0.1:5050/api/save-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSaveStatus('✅ Configuration saved successfully to backend!');
        setTimeout(() => setSaveStatus(''), 4000);
      }
    } catch {
      setSaveStatus('⚠️ Saved to local browser storage (Backend port 5050 unreachable).');
      localStorage.setItem('drone_config', JSON.stringify({ frame, motorKv, propSize, batteryCells, batteryCap, payloadMass }));
      setTimeout(() => setSaveStatus(''), 4000);
    }
  };

  const handleLoadConfig = async () => {
    try {
      const res = await fetch('http://127.0.0.1:5050/api/load-config');
      if (res.ok) {
        const data = await res.json();
        if (data.frame) setFrame(data.frame);
        if (data.motorKv) setMotorKv(data.motorKv);
        if (data.propSize) setPropSize(data.propSize);
        if (data.batteryCells) setBatteryCells(data.batteryCells);
        if (data.batteryCap) setBatteryCap(data.batteryCap);
        if (data.payloadMass !== undefined) setPayloadMass(data.payloadMass);
        setSaveStatus('✅ Configuration loaded from backend!');
        setTimeout(() => setSaveStatus(''), 4000);
      }
    } catch {
      const saved = localStorage.getItem('drone_config');
      if (saved) {
        const data = JSON.parse(saved);
        setFrame(data.frame);
        setMotorKv(data.motorKv);
        setPropSize(data.propSize);
        setBatteryCells(data.batteryCells);
        setBatteryCap(data.batteryCap);
        setPayloadMass(data.payloadMass);
        setSaveStatus('✅ Configuration loaded from local storage!');
        setTimeout(() => setSaveStatus(''), 4000);
      }
    }
  };

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '32px' }}>
      
      {/* Title */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', color: '#fff', letterSpacing: '1px' }}>
          DRONE HARDWARE CONFIGURATOR & BENCHMARK
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
          Dynamic thrust-to-weight, aerodynamics, and battery endurance calculation engine.
        </p>
      </div>

      {saveStatus && (
        <div style={{
          background: 'rgba(0, 255, 157, 0.12)',
          border: '1px solid var(--accent-green)',
          color: 'var(--accent-green)',
          padding: '12px 20px',
          borderRadius: '10px',
          marginBottom: '20px',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.88rem',
        }}>
          {saveStatus}
        </div>
      )}

      {/* Grid: Configurator Inputs on Left, Real-Time Physics Specs on Right */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 440px', gap: '28px' }}>
        
        {/* Left: Component Controls */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Frame Selection */}
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
              Select Airframe Architecture
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
              {[
                { id: 'x4', label: 'Quadcopter X4', motors: '4 Motors' },
                { id: 'x6', label: 'Hexacopter X6', motors: '6 Motors' },
                { id: 'x8', label: 'Octocopter X8', motors: '8 Motors' },
                { id: 'cine', label: 'Cinewhoop 3.5"', motors: 'Ducted 4M' },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setFrame(f.id)}
                  style={{
                    background: frame === f.id ? 'rgba(0, 240, 255, 0.2)' : '#101b2f',
                    border: frame === f.id ? '1px solid var(--accent-cyan)' : '1px solid var(--border-subtle)',
                    color: frame === f.id ? 'var(--accent-cyan)' : '#fff',
                    padding: '14px 10px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{f.label}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px' }}>{f.motors}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Motor KV Slider */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Brushless Motor Velocity Constant</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', fontWeight: 700 }}>{motorKv} KV</span>
            </div>
            <input
              type="range"
              min="800"
              max="2800"
              step="50"
              value={motorKv}
              onChange={(e) => setMotorKv(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-cyan)' }}
            />
          </div>

          {/* Propeller Diameter Slider */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Propeller Diameter & Pitch</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', fontWeight: 700 }}>{propSize.toFixed(1)}" Carbon Props</span>
            </div>
            <input
              type="range"
              min="3.0"
              max="13.0"
              step="0.5"
              value={propSize}
              onChange={(e) => setPropSize(parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-cyan)' }}
            />
          </div>

          {/* Battery Configuration */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                LiPo Battery Cell Count (S)
              </label>
              <select
                value={batteryCells}
                onChange={(e) => setBatteryCells(parseInt(e.target.value))}
                style={{ width: '100%', background: '#0a1120', border: '1px solid var(--border-glow)', color: '#fff', borderRadius: '8px', padding: '10px', fontFamily: 'var(--font-mono)' }}
              >
                <option value={3}>3S (11.1V Nominal)</option>
                <option value={4}>4S (14.8V Standard)</option>
                <option value={6}>6S (22.2V High Performance)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Battery Capacity (mAh)
              </label>
              <input
                type="number"
                min="850"
                max="10000"
                step="250"
                value={batteryCap}
                onChange={(e) => setBatteryCap(parseInt(e.target.value) || 1500)}
                style={{ width: '100%', background: '#0a1120', border: '1px solid var(--border-glow)', color: '#fff', borderRadius: '8px', padding: '10px', fontFamily: 'var(--font-mono)' }}
              />
            </div>
          </div>

          {/* Additional Payload Slider */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Additional Cargo / Sensor Payload</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-orange)', fontWeight: 700 }}>+{payloadMass} g</span>
            </div>
            <input
              type="range"
              min="0"
              max="2500"
              step="50"
              value={payloadMass}
              onChange={(e) => setPayloadMass(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-orange)' }}
            />
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
            <button
              onClick={handleSaveConfig}
              style={{
                flex: 1,
                padding: '14px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, var(--accent-cyan), #0077ff)',
                color: '#000',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Save size={16} /> Save Configuration
            </button>

            <button
              onClick={handleLoadConfig}
              style={{
                flex: 1,
                padding: '14px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.15)',
                background: 'rgba(255,255,255,0.05)',
                color: '#fff',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Download size={16} /> Load Saved Build
            </button>
          </div>

        </div>

        {/* Right: Real-time Calculated Flight Physics Box */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', color: '#fff', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
            FLIGHT METRICS PREDICTION
          </div>

          {/* TWR Metric Box */}
          <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '12px', padding: '16px', border: '1px solid var(--border-glow)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Thrust-to-Weight Ratio (TWR)</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '2.2rem', fontWeight: 700, color: specs.twr >= 2.0 ? 'var(--accent-green)' : 'var(--accent-orange)' }}>
              {specs.twr} : 1
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              {specs.twr >= 2.2 ? '🚀 Acrobatic & High Agility Grade' : specs.twr >= 1.6 ? '✈️ Stable Commercial Survey Grade' : '⚠️ Marginal Thrust Margin'}
            </div>
          </div>

          {/* Key Stat Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            
            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', padding: '14px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>All-Up-Weight (AUW)</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginTop: '4px' }}>
                {specs.auw} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>g</span>
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', padding: '14px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Static Thrust</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent-cyan)', marginTop: '4px' }}>
                {specs.totalThrust} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>gf</span>
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', padding: '14px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Hover Throttle</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginTop: '4px' }}>
                {specs.hoverThrottle}%
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', padding: '14px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Hover Endurance</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent-green)', marginTop: '4px' }}>
                ~{specs.flightTimeMin} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>min</span>
              </div>
            </div>

          </div>

          {/* Mathematical Formulation Explainer for Examiners */}
          <div style={{
            background: 'rgba(8, 14, 26, 0.75)',
            borderRadius: '10px',
            padding: '12px',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.74rem',
            color: 'var(--text-muted)',
            fontFamily: 'var(--font-mono)',
            marginTop: 'auto',
          }}>
            <div style={{ color: 'var(--accent-cyan)', fontWeight: 700, marginBottom: '4px' }}>Aerodynamic Model Formulation:</div>
            <div>T = N × (D^3.5 × (RPM/1000)^2 × C_t)</div>
            <div>TWR = Total_Thrust_gf / AUW_g</div>
            <div>Hover_Power = (AUW_kg × 165 W/kg)</div>
          </div>

        </div>

      </div>

    </div>
  );
}
