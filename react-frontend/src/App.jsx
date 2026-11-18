import React, { useState } from 'react';
import Navbar from './components/Navbar';
import LandingPage from './components/LandingPage';
import FlightSimulator from './components/FlightSimulator';
import DroneBuilder from './components/DroneBuilder';
import ClassicDashboard from './components/ClassicDashboard';

export default function App() {
  const [activeView, setActiveView] = useState('simulator'); // 'landing' | 'simulator' | 'builder' | 'classic'
  const [isAirborne, setIsAirborne] = useState(false);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        activeView={activeView}
        setActiveView={setActiveView}
        isAirborne={isAirborne}
      />

      <main style={{ flex: 1 }}>
        {activeView === 'landing' && <LandingPage setActiveView={setActiveView} />}
        {activeView === 'simulator' && <FlightSimulator setIsAirborne={setIsAirborne} />}
        {activeView === 'builder' && <DroneBuilder />}
        {activeView === 'classic' && <ClassicDashboard />}
      </main>

      <footer style={{
        textAlign: 'center',
        padding: '20px',
        color: 'var(--text-muted)',
        fontSize: '0.75rem',
        borderTop: '1px solid var(--border-subtle)',
        background: 'rgba(5, 10, 20, 0.95)',
        fontFamily: 'var(--font-mono)',
      }}>
        ⚡ AERODRONE PRO // REACT EDITION — FINAL YEAR PROJECT 2026 // FLASK SOCKET.IO BACKEND READY
      </footer>
    </div>
  );
}
