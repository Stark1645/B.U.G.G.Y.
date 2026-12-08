import React from 'react';
import {
  Home,
  Cpu,
  Folder,
  LayoutGrid,
  Terminal,
  CheckSquare,
  Database,
  Volume2,
  Settings,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'system', label: 'System', icon: Cpu },
  { id: 'files', label: 'Files', icon: Folder },
  { id: 'apps', label: 'Apps', icon: LayoutGrid },
  { id: 'log', label: 'Log', icon: Terminal },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'memory', label: 'Memory', icon: Database },
  { id: 'voice', label: 'Voice', icon: Volume2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SidebarNav = ({ activeNav, onSelectNav }) => {
  return (
    <nav className="cyber-sidebar" aria-label="Primary HUD Navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeNav === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`cyber-nav-item ${isActive ? 'active' : ''}`}
            onClick={() => onSelectNav(item.id)}
          >
            <Icon size={14} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default SidebarNav;
