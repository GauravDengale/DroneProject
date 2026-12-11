import React from 'react';
import { Plane, Settings, Zap, Download, Cloud, HardDrive } from 'lucide-react';

export default function DroneForgeNavbar({
  activeView,
  setActiveView,
  onExport,
  hasBuild,
  backendOnline
}) {
  return (
    <header style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '12px 28px',
      background: '#070a12',
      borderBottom: '1px solid #162032',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      {/* Brand: Logo & Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{
          width: '36px',
          height: '36px',
          background: '#1ae5be',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#070a12',
          boxShadow: '0 0 16px rgba(26, 229, 190, 0.4)',
        }}>
          <Plane size={22} style={{ transform: 'rotate(-45deg)' }} />
        </div>
        <div>
          <h1 style={{
            fontSize: '1.25rem',
            fontWeight: 700,
            color: '#ffffff',
            letterSpacing: '0.5px',
            lineHeight: 1.1,
            margin: 0,
          }}>
            AeroCraft 3D
          </h1>
          <p style={{
            fontSize: '0.72rem',
            color: '#64748b',
            letterSpacing: '0.5px',
            margin: 0,
          }}>
            3D UAV Builder
          </p>
        </div>
      </div>

      {/* Center Segmented Pill Toggle: Builder | Simulator */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: '#0d1526',
        padding: '4px',
        borderRadius: '30px',
        border: '1px solid #1e293b',
      }}>
        <button
          onClick={() => setActiveView('builder')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '7px 22px',
            borderRadius: '24px',
            fontSize: '0.86rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            border: 'none',
            background: activeView === 'builder' ? '#1ae5be' : 'transparent',
            color: activeView === 'builder' ? '#070a12' : '#94a3b8',
            boxShadow: activeView === 'builder' ? '0 0 14px rgba(26, 229, 190, 0.35)' : 'none',
          }}
        >
          <Settings size={15} />
          Builder
        </button>

        <button
          onClick={(e) => e.preventDefault()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '7px 22px',
            borderRadius: '24px',
            fontSize: '0.86rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            border: 'none',
            background: activeView === 'simulator' ? '#1ae5be' : 'transparent',
            color: activeView === 'simulator' ? '#070a12' : '#94a3b8',
            boxShadow: activeView === 'simulator' ? '0 0 14px rgba(26, 229, 190, 0.35)' : 'none',
          }}
        >
          <Zap size={15} />
          Simulator
        </button>
      </div>

      {/* Top Right: Status & Persistence Manager */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Persistence Status Pill */}
        <div
          onClick={onExport}
          title={backendOnline ? 'Connected to FastAPI (:8000) with SQLite' : 'Running in Offline LocalStorage Mode'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '20px',
            fontSize: '0.74rem',
            fontWeight: 500,
            cursor: 'pointer',
            background: backendOnline ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.04)',
            border: backendOnline ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid #1e293b',
            color: backendOnline ? '#34d399' : '#94a3b8',
            transition: 'all 0.2s ease',
          }}
        >
          {backendOnline ? <Cloud size={13} /> : <HardDrive size={13} />}
          <span>{backendOnline ? 'FastAPI Sync Online' : 'Local Persistence'}</span>
        </div>

        <button
          onClick={onExport}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '7px 16px',
            borderRadius: '8px',
            fontSize: '0.84rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            border: '1px solid #273549',
            background: 'rgba(255, 255, 255, 0.04)',
            color: '#f1f5f9',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#1ae5be';
            e.currentTarget.style.color = '#1ae5be';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = '#273549';
            e.currentTarget.style.color = '#f1f5f9';
          }}
        >
          <Download size={14} />
          Save & Export
        </button>
      </div>
    </header>
  );
}
