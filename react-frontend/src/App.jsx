import React, { useState } from 'react';
import DroneForgeNavbar from './components/DroneForgeNavbar';
import DroneForgeBuilder from './components/DroneForgeBuilder';
import DroneForgeSimulator from './components/DroneForgeSimulator';
import ClassicDashboard from './components/ClassicDashboard';
import ExportModal from './components/ExportModal';
import { COMPONENT_CATALOG } from './data/droneForgeData';

export default function App() {
  const [activeView, setActiveView] = useState('builder'); // 'builder' | 'simulator' | 'classic'
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Initial drone build matching Figure 7.5 of the Black Book report
  const [installedComponents, setInstalledComponents] = useState(() => {
    const frame = COMPONENT_CATALOG.frames[0]; // X-Frame 250 (120g)
    const motor = COMPONENT_CATALOG.motors[0]; // Motor 2212 (45g * 4 = 180g)
    const prop = COMPONENT_CATALOG.propellers[0]; // Propeller 5x4 (8g * 4 = 32g)
    const bat = COMPONENT_CATALOG.power[1]; // 4S 1500mAh LiPo (180g)
    const fc = COMPONENT_CATALOG.electronics[0]; // Flight Controller F4 (8g)

    return [
      { ...frame, instanceId: `frame-init` },
      ...Array.from({ length: 4 }).map((_, i) => ({ ...motor, instanceId: `motor-${i}-init` })),
      ...Array.from({ length: 4 }).map((_, i) => ({ ...prop, instanceId: `prop-${i}-init` })),
      { ...bat, instanceId: `bat-init` },
      { ...fc, instanceId: `fc-init` },
    ];
  });

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: '#070a12',
      color: '#f1f5f9',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    }}>
      {/* Top Navigation Bar */}
      <DroneForgeNavbar
        activeView={activeView}
        setActiveView={setActiveView}
        onExport={() => setIsExportOpen(true)}
        hasBuild={installedComponents.length > 0}
      />

      {/* Main View Router */}
      <main style={{ flex: 1, position: 'relative' }}>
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
      </main>

      {/* Export Specification Modal */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        installedComponents={installedComponents}
        activeView={activeView}
      />
    </div>
  );
}
