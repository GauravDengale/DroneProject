import React, { useState, useEffect } from 'react';
import { X, Download, FileText, CheckCircle2, Copy, Upload, Cloud, HardDrive, Trash2, RefreshCw, PlusCircle } from 'lucide-react';
import { saveDesign, getSavedDesigns, deleteDesign, getDesignById } from '../services/droneApi';

export default function ExportModal({
  isOpen,
  onClose,
  installedComponents,
  setInstalledComponents,
  backendOnline,
  activeView
}) {
  const [tab, setTab] = useState('export'); // 'export' | 'import' | 'saved'
  const [designName, setDesignName] = useState('');
  const [savedList, setSavedList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [importError, setImportError] = useState('');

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
    components: installedComponents,
    billOfMaterials: installedComponents.map((c) => ({
      category: c.category,
      name: c.name,
      weightGrams: c.weight,
      details: c.thrust ? `${c.thrust}g thrust` : c.size || c.voltage || c.mcu || 'N/A',
    })),
  };

  const jsonString = JSON.stringify(exportData, null, 2);

  // Load saved designs whenever opening modal or switching to 'saved' tab
  useEffect(() => {
    if (isOpen && tab === 'saved') {
      refreshSavedDesigns();
    }
  }, [isOpen, tab]);

  const refreshSavedDesigns = async () => {
    setIsLoading(true);
    try {
      const list = await getSavedDesigns();
      setSavedList(list);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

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

  const handleFileUpload = (e) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        const components = parsed.components || parsed.installedComponents;
        if (Array.isArray(components) && components.length > 0) {
          setInstalledComponents(components);
          alert(`Successfully imported configuration with ${components.length} components!`);
          onClose();
        } else {
          setImportError('Invalid JSON structure: missing components array.');
        }
      } catch (err) {
        setImportError('Failed to parse JSON file. Please check file format.');
      }
    };
    reader.readAsText(file);
  };

  const handleSaveToDatabase = async () => {
    if (!designName.trim()) {
      alert('Please enter a name for this design');
      return;
    }
    setIsLoading(true);
    setSaveSuccessMsg('');
    try {
      const res = await saveDesign(designName.trim(), installedComponents, exportData.metrics);
      setSaveSuccessMsg(`Design "${designName}" saved (${res.mode === 'cloud' ? 'Cloud SQLite' : 'LocalStorage'})!`);
      setDesignName('');
      await refreshSavedDesigns();
    } catch (e) {
      alert('Failed to save design');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSavedDesign = async (item) => {
    setIsLoading(true);
    try {
      const design = await getDesignById(item.id, item.source);
      if (design && Array.isArray(design.components)) {
        setInstalledComponents(design.components);
        alert(`Loaded design: "${item.name}"`);
        onClose();
      } else {
        alert('Could not load components for this design.');
      }
    } catch (e) {
      alert('Error loading design');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteDesign = async (item) => {
    if (!window.confirm(`Delete design "${item.name}"?`)) return;
    await deleteDesign(item.id, item.source);
    await refreshSavedDesigns();
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.78)',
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
        maxWidth: '620px',
        maxHeight: '88vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 22px',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#f8fafc', margin: 0 }}>
              DroneForge Design Manager
            </h3>
            <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '3px 0 0' }}>
              Academic & Persistence Hub • {backendOnline ? 'Cloud Sync Online (FastAPI)' : 'Local Storage Mode'}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid #1e293b',
          background: '#080c16',
          padding: '0 12px',
        }}>
          <button
            onClick={() => setTab('export')}
            style={{
              padding: '10px 18px',
              fontSize: '0.82rem',
              fontWeight: 600,
              background: 'none',
              border: 'none',
              borderBottom: tab === 'export' ? '2px solid #1ae5be' : '2px solid transparent',
              color: tab === 'export' ? '#1ae5be' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Download size={14} /> Export JSON
          </button>
          <button
            onClick={() => setTab('import')}
            style={{
              padding: '10px 18px',
              fontSize: '0.82rem',
              fontWeight: 600,
              background: 'none',
              border: 'none',
              borderBottom: tab === 'import' ? '2px solid #1ae5be' : '2px solid transparent',
              color: tab === 'import' ? '#1ae5be' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Upload size={14} /> Import File
          </button>
          <button
            onClick={() => setTab('saved')}
            style={{
              padding: '10px 18px',
              fontSize: '0.82rem',
              fontWeight: 600,
              background: 'none',
              border: 'none',
              borderBottom: tab === 'saved' ? '2px solid #1ae5be' : '2px solid transparent',
              color: tab === 'saved' ? '#1ae5be' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Cloud size={14} /> Saved Designs ({savedList.length})
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
          {/* TAB 1: EXPORT */}
          {tab === 'export' && (
            <div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                marginBottom: '14px',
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
                fontSize: '0.73rem',
                color: '#a5b4fc',
                fontFamily: 'monospace',
                maxHeight: '210px',
                overflowY: 'auto',
                margin: 0,
              }}>
                {jsonString}
              </pre>
            </div>
          )}

          {/* TAB 2: IMPORT */}
          {tab === 'import' && (
            <div>
              <div style={{
                border: '2px dashed #22344d',
                borderRadius: '12px',
                padding: '30px 20px',
                textAlign: 'center',
                background: 'rgba(255, 255, 255, 0.02)',
                marginBottom: '14px',
              }}>
                <Upload size={36} color="#1ae5be" style={{ marginBottom: '10px' }} />
                <h4 style={{ margin: '0 0 6px', color: '#f1f5f9', fontSize: '0.95rem' }}>
                  Upload DroneForge JSON Configuration
                </h4>
                <p style={{ margin: '0 0 16px', color: '#64748b', fontSize: '0.78rem' }}>
                  Load a previously exported drone build into the 3D builder instantly.
                </p>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  style={{
                    display: 'inline-block',
                    fontSize: '0.82rem',
                    color: '#94a3b8',
                    cursor: 'pointer',
                  }}
                />
              </div>
              {importError && (
                <div style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid #ef4444',
                  color: '#f87171',
                  fontSize: '0.78rem',
                }}>
                  {importError}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SAVED DESIGNS (CLOUD / LOCAL) */}
          {tab === 'saved' && (
            <div>
              {/* Quick Save current build */}
              <div style={{
                display: 'flex',
                gap: '8px',
                marginBottom: '14px',
                background: '#070a14',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid #1e293b',
              }}>
                <input
                  type="text"
                  placeholder="Design name (e.g. Quad 250 Racer)..."
                  value={designName}
                  onChange={(e) => setDesignName(e.target.value)}
                  style={{
                    flex: 1,
                    background: '#0d1526',
                    border: '1px solid #273549',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.82rem',
                    color: '#f8fafc',
                    outline: 'none',
                  }}
                />
                <button
                  onClick={handleSaveToDatabase}
                  disabled={isLoading}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    background: '#1ae5be',
                    color: '#070a12',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <PlusCircle size={15} /> Save Build
                </button>
              </div>

              {saveSuccessMsg && (
                <div style={{
                  padding: '8px 12px',
                  borderRadius: '6px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid #10b981',
                  color: '#34d399',
                  fontSize: '0.76rem',
                  marginBottom: '12px',
                }}>
                  {saveSuccessMsg}
                </div>
              )}

              {/* List of Saved Designs */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#94a3b8' }}>Saved Drone Configurations:</span>
                <button
                  onClick={refreshSavedDesigns}
                  style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem' }}
                >
                  <RefreshCw size={12} /> Refresh
                </button>
              </div>

              {savedList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px 10px', color: '#64748b', fontSize: '0.8rem' }}>
                  No saved designs found. Save your current build above!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                  {savedList.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: '#070a14',
                        border: '1px solid #1a253a',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#f8fafc' }}>
                            {item.name}
                          </span>
                          <span style={{
                            fontSize: '0.66rem',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: item.source === 'cloud' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(148, 163, 184, 0.2)',
                            color: item.source === 'cloud' ? '#60a5fa' : '#94a3b8',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}>
                            {item.source === 'cloud' ? <Cloud size={10} /> : <HardDrive size={10} />}
                            {item.source === 'cloud' ? 'Cloud (FastAPI)' : 'Local Storage'}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recent'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          onClick={() => handleLoadSavedDesign(item)}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '6px',
                            background: 'rgba(26, 229, 190, 0.15)',
                            border: '1px solid #1ae5be',
                            color: '#1ae5be',
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Load
                        </button>
                        <button
                          onClick={() => handleDeleteDesign(item)}
                          style={{
                            padding: '5px 8px',
                            borderRadius: '6px',
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            color: '#f87171',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div style={{
          padding: '14px 22px',
          borderTop: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
            {backendOnline ? '🟢 Connected to SQLite via FastAPI (:8000)' : '⚪ Operating in Standalone LocalStorage Mode'}
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            {tab === 'export' && (
              <>
                <button
                  onClick={handleCopy}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid #1e293b',
                    color: '#cbd5e1',
                    cursor: 'pointer',
                  }}
                >
                  <Copy size={14} /> Copy JSON
                </button>
                <button
                  onClick={handleDownload}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 18px',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    background: '#1ae5be',
                    border: 'none',
                    color: '#070a12',
                    cursor: 'pointer',
                    boxShadow: '0 0 14px rgba(26, 229, 190, 0.3)',
                  }}
                >
                  <Download size={14} /> Download JSON
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
