import React from 'react';
import { Plane, Cpu, ShieldCheck, Compass, Terminal, ArrowRight, Layers, Award } from 'lucide-react';

export default function LandingPage({ setActiveView }) {
  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '40px 32px' }}>
      
      {/* Hero Header */}
      <div style={{ textAlign: 'center', marginBottom: '56px' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          background: 'rgba(0, 240, 255, 0.1)',
          border: '1px solid var(--accent-cyan)',
          padding: '6px 16px',
          borderRadius: '20px',
          color: 'var(--accent-cyan)',
          fontSize: '0.8rem',
          fontWeight: 700,
          fontFamily: 'var(--font-mono)',
          letterSpacing: '1px',
          marginBottom: '20px',
        }}>
          FINAL YEAR PROJECT DEMONSTRATION // 2026
        </div>

        <h1 style={{
          fontFamily: 'var(--font-display)',
          fontSize: '2.8rem',
          fontWeight: 900,
          letterSpacing: '2px',
          background: 'linear-gradient(90deg, #ffffff 20%, var(--accent-cyan) 80%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          marginBottom: '16px',
          lineHeight: 1.2,
        }}>
          AUTONOMOUS DRONE FLIGHT SIMULATOR<br />& DESIGN OPTIMIZATION SUITE
        </h1>

        <p style={{
          maxWidth: '820px',
          margin: '0 auto 32px',
          color: 'var(--text-muted)',
          fontSize: '1.05rem',
          lineHeight: 1.6,
        }}>
          A unified engineering platform combining <strong>high-fidelity 3D aerodynamics</strong>, 
          <strong> real-time PID attitude control</strong>, <strong>MuJoCo physics benchmarking</strong>, 
          and <strong>hardware thrust-to-weight optimization</strong>.
        </p>

        {/* CTA Buttons */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px' }}>
          <button
            onClick={() => setActiveView('simulator')}
            style={{
              background: 'linear-gradient(135deg, var(--accent-cyan), #0077ff)',
              color: '#000',
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: '0.92rem',
              letterSpacing: '1px',
              padding: '16px 32px',
              borderRadius: '12px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 0 25px rgba(0, 240, 255, 0.4)',
            }}
          >
            <Plane size={20} /> LAUNCH 3D SIMULATOR <ArrowRight size={18} />
          </button>

          <button
            onClick={() => setActiveView('builder')}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              color: '#fff',
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: '0.92rem',
              letterSpacing: '1px',
              padding: '16px 28px',
              borderRadius: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <Cpu size={20} /> DRONE BUILDER
          </button>
        </div>
      </div>

      {/* 4 Core Architectural Modules */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '20px',
        marginBottom: '48px',
      }}>
        {[
          {
            icon: Compass,
            title: '3D Physics Flight',
            desc: 'Real-time multi-body flight dynamics with drag, blade-element rotor spin, and chase/orbit camera views.',
          },
          {
            icon: ShieldCheck,
            title: 'PID Flight Controller',
            desc: 'Closed-loop proportional-integral-derivative algorithms maintaining auto-hover and counteracting wind gusts.',
          },
          {
            icon: Layers,
            title: 'Mission Waypoints',
            desc: 'Autonomous multi-point navigation dispatcher with box survey, tower inspection, and telemetry logging.',
          },
          {
            icon: Cpu,
            title: 'Hardware Configurator',
            desc: 'Aerodynamic power-to-weight model evaluating motor KV, propeller pitch, and battery endurance limits.',
          },
        ].map((c, i) => {
          const Icon = c.icon;
          return (
            <div key={i} className="glass-card" style={{ padding: '24px' }}>
              <div style={{
                width: '44px',
                height: '44px',
                background: 'rgba(0, 240, 255, 0.1)',
                border: '1px solid var(--accent-cyan)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-cyan)',
                marginBottom: '16px',
              }}>
                <Icon size={22} />
              </div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem', color: '#fff', marginBottom: '8px' }}>
                {c.title}
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', lineHeight: 1.5 }}>
                {c.desc}
              </p>
            </div>
          );
        })}
      </div>

      {/* Engineering Architecture Diagram Banner */}
      <div className="glass-card" style={{ padding: '32px' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
        }}>
          <div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: '#fff' }}>
              SYSTEM ARCHITECTURE & PIPELINE
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Bi-directional telemetry streaming and control dispatch protocol.
            </p>
          </div>
          <div style={{
            background: 'rgba(0, 255, 157, 0.1)',
            border: '1px solid var(--accent-green)',
            color: 'var(--accent-green)',
            padding: '6px 14px',
            borderRadius: '20px',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.75rem',
            fontWeight: 700,
          }}>
            FLASK SOCKET.IO BRIDGE (PORT 5050)
          </div>
        </div>

        {/* Visual Pipeline Flow */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr auto 1fr auto 1fr',
          alignItems: 'center',
          gap: '12px',
          background: 'rgba(0, 0, 0, 0.4)',
          borderRadius: '12px',
          padding: '24px 20px',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.82rem',
        }}>
          <div style={{ textAlign: 'center', background: '#0a1324', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>MuJoCo Physics</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '4px' }}>C++ Dynamics</div>
          </div>
          <div style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>⇄</div>
          <div style={{ textAlign: 'center', background: '#0a1324', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ color: 'var(--accent-green)', fontWeight: 700 }}>Python App Server</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '4px' }}>Subprocess & PID</div>
          </div>
          <div style={{ color: 'var(--accent-green)', fontWeight: 700 }}>⇄</div>
          <div style={{ textAlign: 'center', background: '#0a1324', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ color: '#fff', fontWeight: 700 }}>Socket.IO Telemetry</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '4px' }}>JSON 60Hz Packet</div>
          </div>
          <div style={{ color: '#fff', fontWeight: 700 }}>⇄</div>
          <div style={{ textAlign: 'center', background: '#0a1324', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-glow)' }}>
            <div style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>React 3D Viewport</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '4px' }}>Three.js Canvas</div>
          </div>
        </div>
      </div>

    </div>
  );
}
