import React from 'react';
import { X, Download, FileText, CheckCircle2, Copy } from 'lucide-react';

export default function ExportModal({ isOpen, onClose, installedComponents, activeView }) {
  if (!isOpen) return null;

  const totalWeight = installedComponents.reduce((acc, c) => acc + (c.weight || 0), 0);
  const motorCount = installedComponents.filter((c) => c.category === 'motors').length;
  const propCount = installedComponents.filter((c) => c.category === 'propellers').length;

  const exportData = {
    project: 'Web-Based Drone Design and Simulation',
    platform: 'DroneForge',
    institution: 'Department of Computer Engineering, Sanjivani College of Engineering, Kopargaon',
    university: 'Savitribai Phule Pune University',
    timestamp: new Date().toISOString(),
    metrics: {
      totalWeightGrams: totalWeight,
      totalComponents: installedComponents.length,
      motorsCount: motorCount,
      propellersCount: propCount,
    },
    billOfMaterials: installedComponents.map((c) => ({
      category: c.category,
      name: c.name,
      weightGrams: c.weight,
      details: c.thrust ? `${c.thrust}g thrust` : c.size || c.voltage || c.mcu || 'N/A',
    })),
  };

  const jsonString = JSON.stringify(exportData, null, 2);

  const handleDownload = () => {
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `droneforge_build_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    alert('Drone configuration JSON copied to clipboard!');
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px',
    }}>
      <div style={{
        background: '#0d1526',
        border: '1px solid #1e293b',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '560px',
        maxHeight: '85vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
      }}>
        {/* Header */}
        <div style={{
          padding: '18px 24px',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#f8fafc', margin: 0 }}>
              Export DroneForge Specification
            </h3>
            <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '3px 0 0' }}>
              Academic & Engineering Configuration JSON
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
            marginBottom: '16px',
          }}>
            <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#070a14', border: '1px solid #1a253a' }}>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Total Mass</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#10b981' }}>{totalWeight}g</div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#070a14', border: '1px solid #1a253a' }}>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Components Installed</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1ae5be' }}>{installedComponents.length} items</div>
            </div>
          </div>

          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#cbd5e1', display: 'block', marginBottom: '6px' }}>
            Specification Preview:
          </label>
          <pre style={{
            background: '#070a14',
            border: '1px solid #1a253a',
            borderRadius: '10px',
            padding: '12px',
            fontSize: '0.74rem',
            color: '#a5b4fc',
            fontFamily: 'monospace',
            maxHeight: '220px',
            overflowY: 'auto',
            margin: 0,
          }}>
            {jsonString}
          </pre>
        </div>

        {/* Footer Actions */}
        <div style={{
          padding: '14px 24px',
          borderTop: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '10px',
        }}>
          <button
            onClick={handleCopy}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '0.82rem',
              fontWeight: 500,
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid #1e293b',
              color: '#cbd5e1',
              cursor: 'pointer',
            }}
          >
            <Copy size={15} /> Copy JSON
          </button>
          <button
            onClick={handleDownload}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 20px',
              borderRadius: '8px',
              fontSize: '0.82rem',
              fontWeight: 600,
              background: '#1ae5be',
              border: 'none',
              color: '#070a12',
              cursor: 'pointer',
              boxShadow: '0 0 14px rgba(26, 229, 190, 0.3)',
            }}
          >
            <Download size={15} /> Download JSON
          </button>
        </div>
      </div>
    </div>
  );
}
