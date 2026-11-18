import React from 'react';
import { Plane, Wrench, Home, LayoutDashboard, Radio } from 'lucide-react';

export default function Navbar({ activeView, setActiveView, isAirborne }) {
  const navItems = [
    { id: 'landing', label: 'Project Home', icon: Home },
    { id: 'simulator', label: '3D Flight Sim', icon: Plane },
    { id: 'builder', label: 'Drone Builder', icon: Wrench },
    { id: 'classic', label: 'MuJoCo Deck', icon: LayoutDashboard },
  ];

  return (
    <header style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '16px 36px',
      background: 'rgba(10, 16, 29, 0.92)',
      backdropFilter: 'blur(16px)',
      borderBottom: '1px solid var(--border-glow)',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      {/* Brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{
          width: '42px',
          height: '42px',
          background: 'linear-gradient(135deg, var(--accent-cyan), #0077ff)',
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 20px rgba(0, 240, 255, 0.5)',
          color: '#000',
        }}>
          <Plane size={24} />
        </div>
        <div>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.25rem',
            letterSpacing: '2px',
            background: 'linear-gradient(90deg, #ffffff, var(--accent-cyan))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            margin: 0,
          }}>
            AERODRONE PRO (REACT)
          </h1>
          <p style={{
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
            letterSpacing: '1px',
            textTransform: 'uppercase',
            margin: 0,
          }}>
            Autonomous UAV Physics & Flight Simulator Suite
          </p>
        </div>
      </div>

      {/* Navigation Buttons & Status Badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  fontFamily: 'var(--font-body)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  border: isActive ? '1px solid var(--accent-cyan)' : '1px solid rgba(255, 255, 255, 0.12)',
                  background: isActive ? 'rgba(0, 240, 255, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                  color: isActive ? 'var(--accent-cyan)' : 'var(--text-muted)',
                }}
              >
                <Icon size={15} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Live Airborne Status Badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 14px',
          borderRadius: '20px',
          fontSize: '0.82rem',
          fontWeight: 600,
          fontFamily: 'var(--font-mono)',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}>
          <div style={{
            width: '9px',
            height: '9px',
            borderRadius: '50%',
            background: isAirborne ? 'var(--accent-cyan)' : 'var(--accent-green)',
            boxShadow: isAirborne ? '0 0 12px var(--accent-cyan)' : '0 0 10px var(--accent-green)',
          }} />
          <span style={{ color: isAirborne ? 'var(--accent-cyan)' : 'var(--text-main)' }}>
            {isAirborne ? 'Airborne' : 'Grounded'}
          </span>
        </div>
      </div>
    </header>
  );
}
