import React, { useState, useEffect, Component } from 'react';
import DroneForgeNavbar from './components/DroneForgeNavbar';
import DroneForgeBuilder from './components/DroneForgeBuilder';
import DroneForgeSimulator from './components/DroneForgeSimulator';
import ClassicDashboard from './components/ClassicDashboard';
import ExportModal from './components/ExportModal';
import { createDefaultDroneBuild } from './data/droneForgeData';
import { getLocalCurrentBuild, setLocalCurrentBuild, checkBackendStatus } from './services/droneApi';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('DroneForge ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '40px',
          textAlign: 'center',
          color: '#f87171',
          background: '#0b1120',
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
        }}>
          <h2>Something went wrong in the 3D viewport.</h2>
          <p style={{ color: '#94a3b8', maxWidth: '500px' }}>
            {this.state.error?.message || 'A WebGL or rendering error occurred.'}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: '#1ae5be',
              color: '#070a12',
              fontWeight: 700,
              padding: '10px 20px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Reload Interface
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState('builder'); // 'builder' | 'simulator' | 'classic'
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [backendOnline, setBackendOnline] = useState(false);

  // Initial drone build (18-component Long Range 500 flagship), or restored from LocalStorage
  const [installedComponents, setInstalledComponents] = useState(() => {
    const saved = getLocalCurrentBuild();
    if (saved && Array.isArray(saved) && saved.length > 0) {
      return saved;
    }

    return createDefaultDroneBuild('init');
  });

  // Auto-save build state to LocalStorage
  useEffect(() => {
    if (installedComponents && installedComponents.length > 0) {
      setLocalCurrentBuild(installedComponents);
    }
  }, [installedComponents]);

  // Monitor FastAPI backend status
  useEffect(() => {
    let isMounted = true;
    const verifyStatus = async () => {
      const { online } = await checkBackendStatus();
      if (isMounted) setBackendOnline(online);
    };

    verifyStatus();
    const interval = setInterval(verifyStatus, 8000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: '#070a12',
      color: '#f1f5f9',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    }}>
      {/* Top Navigation Bar with Live Persistence Indicator */}
      <DroneForgeNavbar
        activeView={activeView}
        setActiveView={setActiveView}
        onExport={() => setIsExportOpen(true)}
        hasBuild={installedComponents.length > 0}
        backendOnline={backendOnline}
      />

      {/* Main View Router */}
      <main style={{ flex: 1, position: 'relative' }}>
        <ErrorBoundary>
          {activeView === 'builder' && (
            <DroneForgeBuilder
              installedComponents={installedComponents}
              setInstalledComponents={setInstalledComponents}
              onProceedToSimulate={() => setActiveView('simulator')}
            />
          )}

          {activeView === 'simulator' && (
            <DroneForgeSimulator
              installedComponents={installedComponents}
              setInstalledComponents={setInstalledComponents}
              onBackToBuilder={() => setActiveView('builder')}
            />
          )}

          {activeView === 'classic' && (
            <ClassicDashboard />
          )}
        </ErrorBoundary>
      </main>

      {/* Design Persistence, Import/Export & Cloud Modal */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        installedComponents={installedComponents}
        setInstalledComponents={setInstalledComponents}
        backendOnline={backendOnline}
        activeView={activeView}
      />
    </div>
  );
}
