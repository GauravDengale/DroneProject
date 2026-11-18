import React, { useState, useEffect, useRef } from 'react';
import DroneForgeCanvas from './DroneForgeCanvas';
import { SIMULATION_TESTS, COMPONENT_CATALOG } from '../data/droneForgeData';
import {
  Target,
  ArrowUp,
  RotateCw,
  Wind,
  Zap,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  TrendingUp,
  Award,
  Layers,
  Sparkles,
} from 'lucide-react';

const TEST_ICONS = {
  'test-hover': Target,
  'test-ascent': ArrowUp,
  'test-yaw': RotateCw,
  'test-wind': Wind,
  'test-speed': Zap,
  'test-flip': Sparkles,
};

export default function DroneForgeSimulator({
  installedComponents = [],
  setInstalledComponents,
  onBackToBuilder,
}) {
  const [activeCategory, setActiveCategory] = useState('Basic');
  const [selectedTestId, setSelectedTestId] = useState('test-hover');
  const [isRunning, setIsRunning] = useState(false);
  const [testStatus, setTestStatus] = useState('Ready'); // 'Ready' | 'Running' | 'Passed'
  const [simProgress, setSimProgress] = useState(0);

  // If user enters simulator with no components, auto-populate standard quad
  useEffect(() => {
    if (installedComponents.length === 0) {
      const frame = COMPONENT_CATALOG.frames[0];
      const motor = COMPONENT_CATALOG.motors[0];
      const prop = COMPONENT_CATALOG.propellers[0];
      const bat = COMPONENT_CATALOG.power[1];
      const fc = COMPONENT_CATALOG.electronics[0];

      setInstalledComponents([
        { ...frame, instanceId: `frame-default` },
        ...Array.from({ length: 4 }).map((_, i) => ({ ...motor, instanceId: `motor-${i}-default` })),
        ...Array.from({ length: 4 }).map((_, i) => ({ ...prop, instanceId: `prop-${i}-default` })),
        { ...bat, instanceId: `bat-default` },
        { ...fc, instanceId: `fc-default` },
      ]);
    }
  }, [installedComponents, setInstalledComponents]);

  // Find active test object
  const allTests = [
    ...(SIMULATION_TESTS.Basic || []),
    ...(SIMULATION_TESTS.Advanced || []),
    ...(SIMULATION_TESTS.Extreme || []),
  ];
  const activeTest = allTests.find((t) => t.id === selectedTestId) || allTests[0];

  // Simulation timer
  useEffect(() => {
    let interval = null;
    if (isRunning) {
      interval = setInterval(() => {
        setSimProgress((prev) => {
          if (prev >= 100) {
            setIsRunning(false);
            setTestStatus('Passed');
            return 100;
          }
          return prev + 2; // ~5 seconds simulation loop
        });
      }, 100);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning]);

  // Run Selected Test button click
  const handleRunTest = () => {
    setSimProgress(0);
    setTestStatus('Running');
    setIsRunning(true);
  };

  // Toggle Play / Pause on timeline
  const handleTogglePlay = () => {
    if (testStatus === 'Passed' && simProgress >= 100) {
      setSimProgress(0);
      setTestStatus('Running');
      setIsRunning(true);
      return;
    }
    setIsRunning(!isRunning);
    if (!isRunning && testStatus === 'Ready') {
      setTestStatus('Running');
    }
  };

  // Reset Test
  const handleResetTest = () => {
    setIsRunning(false);
    setSimProgress(0);
    setTestStatus('Ready');
  };

  // Select test
  const handleSelectTest = (testId) => {
    setSelectedTestId(testId);
    setIsRunning(false);
    setSimProgress(0);
    setTestStatus('Ready');
  };

  const ActiveIcon = TEST_ICONS[activeTest.id] || Target;

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '320px 1fr 340px',
      height: 'calc(100vh - 61px)',
      background: '#070a12',
      color: '#f1f5f9',
      overflow: 'hidden',
    }}>
      {/* ================= LEFT PANEL: TEST LIBRARY ================= */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        background: '#0a0f1d',
        borderRight: '1px solid #162032',
        overflow: 'hidden',
      }}>
        {/* Panel Header */}
        <div style={{
          padding: '18px 20px 14px',
          borderBottom: '1px solid #162032',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#1ae5be', boxShadow: '0 0 8px #1ae5be' }} />
            <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc', margin: 0 }}>
              Test Library
            </h2>
          </div>
          <p style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '4px', margin: 0 }}>
            Standard aerodynamic & stability benchmarks
          </p>
        </div>

        {/* Category Filter Pills: Basic, Advanced, Extreme */}
        <div style={{
          display: 'flex',
          gap: '8px',
          padding: '14px 18px',
          borderBottom: '1px solid #162032',
          background: '#070a14',
        }}>
          {['Basic', 'Advanced', 'Extreme'].map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                style={{
                  flex: 1,
                  padding: '6px 0',
                  textAlign: 'center',
                  borderRadius: '16px',
                  fontSize: '0.78rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  border: isActive ? '1px solid #1ae5be' : '1px solid #1e293b',
                  background: isActive ? '#7dd3fc' : 'rgba(255, 255, 255, 0.03)',
                  color: isActive ? '#070a12' : '#94a3b8',
                  transition: 'all 0.15s ease',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Test Cards List */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}>
          {(SIMULATION_TESTS[activeCategory] || []).map((test) => {
            const isSelected = selectedTestId === test.id;
            const Icon = TEST_ICONS[test.id] || Target;

            return (
              <div
                key={test.id}
                onClick={() => handleSelectTest(test.id)}
                style={{
                  display: 'flex',
                  gap: '12px',
                  padding: '14px',
                  background: isSelected ? 'rgba(26, 229, 190, 0.06)' : '#0d1526',
                  borderRadius: '12px',
                  border: isSelected ? '1px solid #1ae5be' : '1px solid #1a253a',
                  boxShadow: isSelected ? '0 0 16px rgba(26, 229, 190, 0.15)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                }}
              >
                {/* Icon Box */}
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: isSelected ? '#1ae5be' : 'rgba(26, 229, 190, 0.12)',
                  color: isSelected ? '#070a12' : '#1ae5be',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <Icon size={20} />
                </div>

                {/* Details */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                  }}>
                    <h4 style={{
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      color: isSelected ? '#ffffff' : '#f1f5f9',
                      margin: 0,
                    }}>
                      {test.name}
                    </h4>
                    <span style={{
                      fontSize: '0.7rem',
                      color: '#64748b',
                      fontFamily: 'monospace',
                    }}>
                      {test.duration}
                    </span>
                  </div>
                  <p style={{
                    fontSize: '0.74rem',
                    color: '#94a3b8',
                    marginTop: '4px',
                    lineHeight: 1.35,
                    margin: 0,
                  }}>
                    {test.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Run Test Button (prominent cyan button matching Figure 7.6) */}
        <div style={{ padding: '16px', background: '#070a14', borderTop: '1px solid #162032' }}>
          <button
            onClick={handleRunTest}
            disabled={isRunning}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '24px',
              background: isRunning ? 'rgba(26, 229, 190, 0.3)' : '#1ae5be',
              border: 'none',
              color: '#070a12',
              fontSize: '0.92rem',
              fontWeight: 700,
              cursor: isRunning ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              transition: 'all 0.2s',
              boxShadow: isRunning ? 'none' : '0 0 20px rgba(26, 229, 190, 0.4)',
            }}
          >
            {isRunning ? (
              <>Running Simulation ({simProgress}%)...</>
            ) : (
              <>Run Selected Test</>
            )}
          </button>
        </div>
      </div>

      {/* ================= CENTER PANEL: SIMULATION VIEW ================= */}
      <div style={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
        {/* Floating Top Left Active Test Pill inside Canvas */}
        <div style={{
          position: 'absolute',
          top: '20px',
          left: '20px',
          zIndex: 10,
          background: 'rgba(10, 16, 28, 0.88)',
          backdropFilter: 'blur(10px)',
          border: '1px solid #1e293b',
          borderRadius: '12px',
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
        }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            background: 'rgba(26, 229, 190, 0.15)',
            color: '#1ae5be',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <ActiveIcon size={18} />
          </div>
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
              {activeTest.name}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
              {activeTest.category} • {activeTest.duration}
            </div>
          </div>
        </div>

        {/* 3D Canvas */}
        <DroneForgeCanvas
          installedComponents={installedComponents}
          isSimulating={isRunning || testStatus === 'Passed'}
          simProgress={simProgress}
          activeTest={activeTest}
        />

        {/* Floating Bottom Media Player Timeline Bar (Figure 7.6, 7.7) */}
        <div style={{
          position: 'absolute',
          bottom: '20px',
          left: '24px',
          right: '24px',
          zIndex: 10,
          background: 'rgba(10, 16, 28, 0.92)',
          backdropFilter: 'blur(12px)',
          border: '1px solid #1e293b',
          borderRadius: '14px',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
        }}>
          {/* Play / Pause Toggle Button */}
          <button
            onClick={handleTogglePlay}
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '8px',
              background: '#1ae5be',
              border: 'none',
              color: '#070a12',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 0 12px rgba(26, 229, 190, 0.4)',
              flexShrink: 0,
            }}
          >
            {isRunning ? <Pause size={18} /> : <Play size={18} style={{ marginLeft: '2px' }} />}
          </button>

          {/* Reset Scrub Button */}
          <button
            onClick={handleResetTest}
            title="Reset flight"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid #1e293b',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <RotateCcw size={15} />
          </button>

          {/* Timeline Scrubber / Progress Bar */}
          <div style={{ flex: 1, position: 'relative' }}>
            <div style={{
              height: '8px',
              background: '#131e33',
              borderRadius: '4px',
              overflow: 'hidden',
              cursor: 'pointer',
            }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const newPct = Math.round((clickX / rect.width) * 100);
              setSimProgress(Math.min(Math.max(newPct, 0), 100));
            }}
            >
              <div style={{
                height: '100%',
                width: `${simProgress}%`,
                background: 'linear-gradient(90deg, #1ae5be, #8b5cf6)',
                transition: isRunning ? 'width 0.1s linear' : 'width 0.2s ease',
                boxShadow: '0 0 12px rgba(26, 229, 190, 0.6)',
              }} />
            </div>
          </div>

          {/* Percentage */}
          <div style={{
            fontSize: '0.84rem',
            fontFamily: 'monospace',
            fontWeight: 700,
            color: '#1ae5be',
            minWidth: '42px',
            textAlign: 'right',
          }}>
            {simProgress}%
          </div>
        </div>
      </div>

      {/* ================= RIGHT PANEL: TEST RESULTS ================= */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        background: '#0a0f1d',
        borderLeft: '1px solid #162032',
        overflow: 'hidden',
      }}>
        {/* Panel Header */}
        <div style={{
          padding: '18px 20px 14px',
          borderBottom: '1px solid #162032',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#c084fc', boxShadow: '0 0 8px #c084fc' }} />
            <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc', margin: 0 }}>
              Test Results
            </h2>
          </div>
        </div>

        {/* Status Header: Test Status + Badge & Pass Counter */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid #162032',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#e2e8f0' }}>
              Test Status
            </span>
            <span style={{
              fontSize: '0.76rem',
              fontWeight: 600,
              padding: '3px 12px',
              borderRadius: '12px',
              background: testStatus === 'Passed' ? 'rgba(16, 185, 129, 0.15)' : testStatus === 'Running' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.05)',
              border: testStatus === 'Passed' ? '1px solid #10b981' : testStatus === 'Running' ? '1px solid #f59e0b' : '1px solid #1e293b',
              color: testStatus === 'Passed' ? '#10b981' : testStatus === 'Running' ? '#f59e0b' : '#94a3b8',
            }}>
              {testStatus}
            </span>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.8rem',
            color: testStatus === 'Passed' ? '#10b981' : '#64748b',
            fontWeight: 500,
          }}>
            <CheckCircle2 size={15} />
            <span>{testStatus === 'Passed' ? '4 Pass' : isRunning ? 'Evaluating...' : 'Ready for test run'}</span>
          </div>
        </div>

        {/* Quantitative Performance Scorecards (Figure 7.7) */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}>
          {/* 1. Stability Score */}
          <div style={{
            padding: '14px',
            borderRadius: '10px',
            background: '#0d1526',
            border: '1px solid #1a253a',
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '6px',
            }}>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Stability Score</span>
              <TrendingUp size={14} style={{ color: '#1ae5be' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '1.45rem', fontWeight: 700, color: '#f8fafc' }}>
                {testStatus === 'Passed' ? `${activeTest.metrics.stabilityScore}%` : '—'}
              </span>
              {testStatus === 'Passed' && (
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: '#10b981',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  padding: '2px 8px',
                  borderRadius: '4px',
                }}>
                  PASS
                </span>
              )}
            </div>
          </div>

          {/* 2. Power Efficiency */}
          <div style={{
            padding: '14px',
            borderRadius: '10px',
            background: '#0d1526',
            border: '1px solid #1a253a',
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '6px',
            }}>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Power Efficiency</span>
              <TrendingUp size={14} style={{ color: '#1ae5be' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '1.45rem', fontWeight: 700, color: '#f8fafc' }}>
                {testStatus === 'Passed' ? `${activeTest.metrics.powerEfficiency}%` : '—'}
              </span>
              {testStatus === 'Passed' && (
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: '#10b981',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  padding: '2px 8px',
                  borderRadius: '4px',
                }}>
                  PASS
                </span>
              )}
            </div>
          </div>

          {/* 3. Response Time */}
          <div style={{
            padding: '14px',
            borderRadius: '10px',
            background: '#0d1526',
            border: '1px solid #1a253a',
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '6px',
            }}>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Response Time</span>
              <TrendingUp size={14} style={{ color: '#1ae5be' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '1.45rem', fontWeight: 700, color: '#f8fafc' }}>
                {testStatus === 'Passed' ? activeTest.metrics.responseTime : '—'}
              </span>
              {testStatus === 'Passed' && (
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: '#10b981',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  padding: '2px 8px',
                  borderRadius: '4px',
                }}>
                  PASS
                </span>
              )}
            </div>
          </div>

          {/* 4. Thrust/Weight */}
          <div style={{
            padding: '14px',
            borderRadius: '10px',
            background: '#0d1526',
            border: '1px solid #1a253a',
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '6px',
            }}>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Thrust/Weight</span>
              <TrendingUp size={14} style={{ color: '#1ae5be' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '1.45rem', fontWeight: 700, color: '#f8fafc' }}>
                {testStatus === 'Passed' ? activeTest.metrics.thrustWeight : '—'}
              </span>
              {testStatus === 'Passed' && (
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: '#10b981',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  padding: '2px 8px',
                  borderRadius: '4px',
                }}>
                  PASS
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Recommendations Card (Figure 7.7) */}
        <div style={{
          padding: '16px 20px',
          background: '#070a14',
          borderTop: '1px solid #162032',
        }}>
          <h3 style={{
            fontSize: '0.74rem',
            fontWeight: 700,
            letterSpacing: '0.5px',
            color: '#94a3b8',
            textTransform: 'uppercase',
            marginBottom: '8px',
          }}>
            Recommendations
          </h3>
          <div style={{
            padding: '12px 14px',
            borderRadius: '10px',
            background: '#0d1526',
            border: '1px solid #1a253a',
            fontSize: '0.78rem',
            lineHeight: 1.45,
            color: testStatus === 'Passed' ? '#94a3b8' : '#64748b',
          }}>
            {testStatus === 'Passed'
              ? activeTest.recommendation
              : 'Run the selected flight benchmark to compute and validate telemetry and flight controller response.'}
          </div>
        </div>
      </div>
    </div>
  );
}
