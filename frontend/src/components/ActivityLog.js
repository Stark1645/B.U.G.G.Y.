import React, { useRef, useEffect } from 'react';
import { Terminal, Shield, Cpu } from 'lucide-react';

const ActivityLog = ({ logs }) => {
  const terminalEndRef = useRef(null);

  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const getLogClass = (state) => {
    switch (state) {
      case 'COMPLETED':
        return 'log-success';
      case 'FAILED':
      case 'CANCELLED':
        return 'log-error';
      case 'AWAITING_APPROVAL':
        return 'log-warn';
      default:
        return 'log-info';
    }
  };

  return (
    <div className="glass-panel activity-log">
      <div className="panel-header">
        <h3 className="panel-title">
          <Terminal size={16} /> Real-Time Tool Activity Log
        </h3>
      </div>

      <div className="terminal-window">
        {logs.length === 0 ? (
          <div style={{ color: 'var(--text-dim)', fontStyle: 'italic' }}>
            [System initialized. Listening for agent execution telemetry...]
          </div>
        ) : (
          logs.map((log, index) => (
            <div key={index} className={`log-entry ${getLogClass(log.state)}`}>
              <span className="log-time">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
              <strong>[{log.state || 'SYSTEM'}]</strong> {log.message}
            </div>
          ))
        )}
        <div ref={terminalEndRef} />
      </div>
    </div>
  );
};

export default ActivityLog;
