import React from 'react';
import {
  Activity,
  Cpu,
  HardDrive,
  Zap,
  Rocket,
  Code2,
  MessageSquare,
  Settings,
  Calendar,
  Volume2,
} from 'lucide-react';

const LeftInfoPanel = ({
  health,
  onRunApp,
  onScanCode,
  onOpenChat,
  onAutomate,
  onOpenPlan,
  onOpenVoices,
}) => {
  const cpuPct = health ? Math.round(health.cpu_percent) : null;
  const ramPct = health
    ? Math.round(health.ram_percent || (health.ram_used_gb / health.ram_total_gb) * 100)
    : null;
  const diskCPct = health && health.disk_c_percent > 0 ? Math.round(health.disk_c_percent) : null;
  const diskEPct = health && health.disk_e_percent > 0 ? Math.round(health.disk_e_percent) : null;

  return (
    <div className="cyber-side-col">
      {/* System Status */}
      <section className="cyber-card">
        <div className="cyber-card-header">
          <h3 className="cyber-card-title">
            <Activity size={14} color="#00E5FF" /> System Status
          </h3>
        </div>

        <div className="sys-row">
          <div className="sys-row-top">
            <span className="sys-label">
              <Cpu size={13} color="#00E5FF" /> CPU
            </span>
            <span className="sys-val">{cpuPct !== null ? `${cpuPct}%` : '--'}</span>
          </div>
          <div className="sys-bar-track">
            <div className="sys-bar-fill fill-cpu" style={{ width: `${cpuPct || 0}%` }} />
          </div>
        </div>

        <div className="sys-row">
          <div className="sys-row-top">
            <span className="sys-label">
              <Activity size={13} color="#20E58A" /> RAM
            </span>
            <span className="sys-val">{ramPct !== null ? `${ramPct}%` : '--'}</span>
          </div>
          <div className="sys-bar-track">
            <div className="sys-bar-fill fill-ram" style={{ width: `${ramPct || 0}%` }} />
          </div>
        </div>

        <div className="sys-row">
          <div className="sys-row-top">
            <span className="sys-label">
              <HardDrive size={13} color="#00E5FF" /> Disk (C:)
            </span>
            <span className="sys-val">{diskCPct !== null ? `${diskCPct}%` : '--'}</span>
          </div>
          <div className="sys-bar-track">
            <div className="sys-bar-fill fill-disk" style={{ width: `${diskCPct || 0}%` }} />
          </div>
        </div>

        {diskEPct !== null && (
          <div className="sys-row">
            <div className="sys-row-top">
              <span className="sys-label">
                <HardDrive size={13} color="#72F4FF" /> Disk (E:)
              </span>
              <span className="sys-val">{diskEPct}%</span>
            </div>
            <div className="sys-bar-track">
              <div className="sys-bar-fill fill-disk" style={{ width: `${diskEPct}%` }} />
            </div>
          </div>
        )}
      </section>

      {/* Quick Actions 3x2 Grid */}
      <section className="cyber-card" style={{ flex: 1 }}>
        <div className="cyber-card-header">
          <h3 className="cyber-card-title">
            <Zap size={14} color="#00E5FF" /> Quick Actions
          </h3>
        </div>

        <div className="quick-grid">
          <button type="button" className="quick-tile" onClick={onRunApp}>
            <Rocket size={18} />
            <span>Run App</span>
          </button>
          <button type="button" className="quick-tile" onClick={onScanCode}>
            <Code2 size={18} />
            <span>Code</span>
          </button>
          <button type="button" className="quick-tile" onClick={onOpenChat}>
            <MessageSquare size={18} />
            <span>Chat</span>
          </button>
          <button type="button" className="quick-tile" onClick={onAutomate}>
            <Settings size={18} />
            <span>Automate</span>
          </button>
          <button type="button" className="quick-tile" onClick={onOpenPlan}>
            <Calendar size={18} />
            <span>Plan</span>
          </button>
          <button type="button" className="quick-tile" onClick={onOpenVoices}>
            <Volume2 size={18} />
            <span>Voices</span>
          </button>
        </div>
      </section>
    </div>
  );
};

export default LeftInfoPanel;
