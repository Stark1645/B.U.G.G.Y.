import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Database, Plus, Trash2, Shield, Folder } from 'lucide-react';
import { MemoryAPI } from '../services/api';

const Settings = () => {
  const [memories, setMemories] = useState([]);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newCategory, setNewCategory] = useState('preference');

  const loadMemories = async () => {
    try {
      const data = await MemoryAPI.listMemories();
      setMemories(data.memories || []);
    } catch (e) {
      console.error('Failed to load memories:', e);
    }
  };

  useEffect(() => {
    loadMemories();
  }, []);

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;

    try {
      await MemoryAPI.createMemory(newCategory, newKey.trim(), newValue.trim());
      setNewKey('');
      setNewValue('');
      loadMemories();
    } catch (e) {
      console.error('Failed to create memory:', e);
    }
  };

  const handleDelete = async (id) => {
    try {
      await MemoryAPI.deleteMemory(id);
      loadMemories();
    } catch (e) {
      console.error('Failed to delete memory:', e);
    }
  };

  return (
    <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, minHeight: 0 }}>
      <div className="panel-header">
        <h3 className="panel-title">
          <Database size={16} /> Persistent Memory & Controls
        </h3>
      </div>

      <form onSubmit={handleAddMemory} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            style={{
              background: '#0d1322',
              color: 'white',
              border: '1px solid var(--border-subtle)',
              borderRadius: '6px',
              padding: '6px 8px',
              fontSize: '12px'
            }}
          >
            <option value="preference">Preference</option>
            <option value="fact">Fact</option>
            <option value="workspace">Workspace</option>
          </select>
          <input
            type="text"
            placeholder="Key (e.g. favorite_browser)"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            style={{
              flex: 1,
              background: '#0d1322',
              color: 'white',
              border: '1px solid var(--border-subtle)',
              borderRadius: '6px',
              padding: '6px 10px',
              fontSize: '12px'
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            placeholder="Value (e.g. Antigravity IDE)"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            style={{
              flex: 1,
              background: '#0d1322',
              color: 'white',
              border: '1px solid var(--border-subtle)',
              borderRadius: '6px',
              padding: '6px 10px',
              fontSize: '12px'
            }}
          />
          <button
            type="submit"
            style={{
              background: 'var(--blue-primary)',
              border: 'none',
              color: 'white',
              borderRadius: '6px',
              padding: '0 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '12px',
              fontWeight: 600
            }}
          >
            <Plus size={14} /> Add
          </button>
        </div>
      </form>

      <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {memories.length === 0 ? (
          <div style={{ color: 'var(--text-dim)', fontSize: '12px' }}>No memories stored yet.</div>
        ) : (
          memories.map((m) => (
            <div
              key={m.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '6px 10px',
                background: 'rgba(15, 23, 42, 0.4)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
                fontSize: '12px'
              }}
            >
              <div>
                <span style={{ color: 'var(--cyan-primary)', fontWeight: 600 }}>{m.key}: </span>
                <span style={{ color: '#ffffff' }}>{m.value}</span>
                <span style={{ color: 'var(--text-dim)', marginLeft: 6, fontSize: '10px' }}>({m.category})</span>
              </div>
              <button
                onClick={() => handleDelete(m.id)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer' }}
                title="Delete memory"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Settings;
