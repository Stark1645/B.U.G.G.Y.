import React from 'react';
import { Mic, LayoutGrid, Zap, Calendar, Monitor } from 'lucide-react';

const BottomActionBar = ({
  onTalkToBuggy,
  onOpenApps,
  onRunTask,
  onCompanionChat,
  onSystemControl,
}) => {
  return (
    <footer className="cyber-bottom-dock">
      <button type="button" className="cyber-dock-btn" onClick={onTalkToBuggy}>
        <Mic size={18} />
        <span>TALK TO BUGGY</span>
      </button>

      <button type="button" className="cyber-dock-btn" onClick={onOpenApps}>
        <LayoutGrid size={18} />
        <span>OPEN APPS</span>
      </button>

      <button type="button" className="cyber-dock-btn" onClick={onRunTask}>
        <Zap size={18} />
        <span>RUN A TASK</span>
      </button>

      <button type="button" className="cyber-dock-btn" onClick={onCompanionChat}>
        <Calendar size={18} />
        <span>COMPANION CHAT</span>
      </button>

      <button type="button" className="cyber-dock-btn" onClick={onSystemControl}>
        <Monitor size={18} />
        <span>SYSTEM CONTROL</span>
      </button>
    </footer>
  );
};

export default BottomActionBar;
