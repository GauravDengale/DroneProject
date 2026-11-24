import React, { useState, useEffect, useRef } from 'react';
import { socket } from '../services/socket';
import { Play, Square, Terminal, Cpu, CheckCircle } from 'lucide-react';

export default function ClassicDashboard() {
  const [status, setStatus] = useState('stopped');
  const [logs, setLogs] = useState([
    '[SYSTEM] MuJoCo bridge deck loaded. Ready to launch physics engine.',
  ]);
  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  useEffect(() => {
    socket.on('simulation_status', (data) => {
      setStatus(data.status);
      setLogs((prev) => [...prev, `[STATUS] Simulation ${data.status}`]);
    });

    socket.on('simulation_output', (data) => {
      setLogs((prev) => [...prev.slice(-100), data.data]);
    });

    return () => {
      socket.off('simulation_status');
      socket.off('simulation_output');
    };
  }, []);

  const handleStart = () => {
    socket.emit('start_simulation');
  };

  const handleStop = () => {
    socket.emit('stop_simulation');
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', color: '#fff' }}>
          MUJOCO NATIVE SIMULATION DECK
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
          Direct sub-process runner for <code>drone_sim_mujoco.py</code> with live stdio telemetry piping.
        </p>
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Controls Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={handleStart}
              disabled={status === 'started'}
              style={{
                background: status === 'started' ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, var(--accent-green), #00b4d8)',
                color: status === 'started' ? 'var(--text-muted)' : '#05141b',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.86rem',
                padding: '12px 24px',
                borderRadius: '8px',
                border: 'none',
                cursor: status === 'started' ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Play size={16} /> Start MuJoCo Simulation
            </button>

            <button
              onClick={handleStop}
              disabled={status !== 'started'}
              style={{
                background: status !== 'started' ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, var(--accent-red), #d90429)',
                color: '#fff',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.86rem',
                padding: '12px 24px',
                borderRadius: '8px',
                border: 'none',
                cursor: status !== 'started' ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Square size={16} /> Stop Simulation
            </button>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.82rem',
            background: 'rgba(255,255,255,0.03)',
            padding: '8px 16px',
            borderRadius: '20px',
            border: '1px solid var(--border-subtle)',
          }}>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: status === 'started' ? 'var(--accent-green)' : 'var(--text-muted)',
              boxShadow: status === 'started' ? '0 0 10px var(--accent-green)' : 'none',
            }} />
            <span>Process: <strong>{status.toUpperCase()}</strong></span>
          </div>
        </div>

        {/* Console Box */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
            <Terminal size={14} color="var(--accent-cyan)" />
            <span>Live Standard Output Stream</span>
          </div>
          <div style={{
            background: '#04070d',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            padding: '14px',
            height: '380px',
            overflowY: 'auto',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.78rem',
            color: '#38ef7d',
            lineHeight: 1.5,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}>
            {logs.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>

      </div>
    </div>
  );
}
