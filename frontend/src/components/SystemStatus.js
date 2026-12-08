import React, { useState, useEffect } from 'react';
import { Cpu, HardDrive, Activity, Server, Zap } from 'lucide-react';
import { HealthAPI } from '../services/api';

const SystemStatus = () => {
  const [health, setHealth] = useState(null);

  const fetchHealth = async () => {
    try {
      const data = await HealthAPI.getHealth();
      setHealth(data);
    } catch (e) {
      console.warn('Could not reach health endpoint:', e);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 3000);
    return () => clearInterval(interval);
  }, []);

  if (!health) {
    return (
      <div className="glass-panel system-status">
        <div className="panel-header">
          <h3 className="panel-title">
            <Activity size={16} /> Telemetry
          </h3>
        </div>
        <div style={{ color: 'var(--text-dim)', fontSize: '12px' }}>Connecting to agent daemon...</div>
      </div>
    );
  }

  const ramPercent = Math.round((health.ram_used_gb / health.ram_total_gb) * 100);

  return (
    <div className="glass-panel system-status">
      <div className="panel-header">
        <h3 className="panel-title">
          <Activity size={16} /> System Telemetry
        </h3>
        <span className={`status-chip ${health.ollama_online ? 'chip-ok' : 'chip-bad'}`}>
          OLLAMA: {health.ollama_online ? 'ONLINE' : 'OFFLINE'}
        </span>
      </div>

      <div>
        <div className="metric-row">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Cpu size={14} color="var(--cyan-primary)" /> CPU Utilization
          </span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>{health.cpu_percent}%</span>
        </div>
        <div className="metric-bar-bg">
          <div className="metric-bar-fill" style={{ width: `${Math.min(health.cpu_percent, 100)}%` }} />
        </div>
      </div>

      <div>
        <div className="metric-row">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Server size={14} color="#a855f7" /> Memory (RAM)
          </span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>
            {health.ram_used_gb} / {health.ram_total_gb} GB ({ramPercent}%)
          </span>
        </div>
        <div className="metric-bar-bg">
          <div className="metric-bar-fill" style={{ width: `${ramPercent}%`, background: 'linear-gradient(90deg, #6366f1, #a855f7)' }} />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
        <span style={{ color: 'var(--text-muted)' }}>Local Model:</span>
        <span style={{ color: '#38bdf8', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{health.model_name}</span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
        <span style={{ color: 'var(--text-muted)' }}>Stored Memories:</span>
        <span style={{ color: '#ffffff', fontFamily: 'var(--font-mono)' }}>{health.memory_records_count} records</span>
      </div>
    </div>
  );
};

export default SystemStatus;
