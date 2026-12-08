import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle,
  Clock,
  PlayCircle,
  XCircle,
  Cpu,
  Activity,
  Terminal,
  ShieldCheck,
  MessageSquare,
  Heart,
  Trash2,
  Plus,
  Send,
  Folder,
  LayoutGrid,
  Sliders,
  Search,
  Rocket,
} from 'lucide-react';
import { ToolsAPI } from '../services/api';

export const TaskHUDDrawer = ({ isOpen, onClose, currentTask, onCancelTask }) => {
  if (!isOpen) return null;

  const plan = currentTask?.plan;
  const isRunning = currentTask && !['COMPLETED', 'FAILED', 'CANCELLED'].includes(currentTask.state);

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '650px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <Activity size={18} /> ACTIVE TASK MATRIX
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content">
          {!currentTask ? (
            <div style={{ color: '#94a3b8', textAlign: 'center', padding: '30px' }}>
              No active operations in progress.
            </div>
          ) : (
            <div>
              <div style={{ background: 'rgba(6, 12, 32, 0.8)', padding: '16px', borderRadius: '10px', border: '1px solid rgba(0,242,254,0.3)', marginBottom: '16px' }}>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#ffffff' }}>{currentTask.original_goal}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: '12px' }}>
                  <span style={{ color: 'var(--holo-cyan)', fontFamily: 'var(--holo-font-mono)' }}>ID: {currentTask.task_id}</span>
                  <span style={{ color: '#38bdf8', fontWeight: 700 }}>STATE: {currentTask.state}</span>
                </div>
                {plan && <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: 6 }}>{plan.summary}</div>}
              </div>

              {isRunning && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
                  <button
                    onClick={() => onCancelTask(currentTask.task_id)}
                    style={{ background: 'transparent', border: '1px solid var(--holo-alert)', color: 'var(--holo-alert)', padding: '4px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Abort Active Task
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {plan?.steps?.map((step) => {
                  let icon = <Clock size={16} color="#64748b" />;
                  let borderCol = '#334155';
                  if (step.status === 'verified') {
                    icon = <CheckCircle size={16} color="var(--holo-success)" />;
                    borderCol = 'var(--holo-success)';
                  } else if (step.status === 'executing') {
                    icon = <PlayCircle size={16} color="var(--holo-cyan)" />;
                    borderCol = 'var(--holo-cyan)';
                  } else if (step.status === 'failed') {
                    icon = <XCircle size={16} color="var(--holo-alert)" />;
                    borderCol = 'var(--holo-alert)';
                  }

                  return (
                    <div key={step.step_id} style={{ display: 'flex', gap: 12, padding: '12px', background: 'rgba(13,24,54,0.6)', borderLeft: `3px solid ${borderCol}`, borderRadius: '8px' }}>
                      <div>{icon}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 600, fontSize: '13px', color: '#ffffff' }}>{step.title}</span>
                          <span style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--holo-cyan)', fontFamily: 'var(--holo-font-mono)' }}>{step.status}</span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: 2 }}>{step.description}</div>
                        {step.verification_notes && (
                          <div style={{ fontSize: '11px', color: 'var(--holo-success)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                            <ShieldCheck size={12} /> {step.verification_notes}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const DiagnosticsHUDDrawer = ({ isOpen, onClose, health }) => {
  if (!isOpen) return null;

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '550px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <Cpu size={18} /> HARDWARE & AI TELEMETRY
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!health ? (
            <div style={{ color: '#94a3b8' }}>Gathering telemetry...</div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: 'rgba(6,12,32,0.8)', borderRadius: '8px', border: '1px solid rgba(0,242,254,0.2)' }}>
                <span style={{ color: '#94a3b8' }}>Ollama Local Daemon:</span>
                <span style={{ color: health.ollama_online ? 'var(--holo-success)' : 'var(--holo-alert)', fontWeight: 700 }}>
                  {health.ollama_online ? 'ONLINE (ACTIVE)' : 'OFFLINE'}
                </span>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: 6 }}>
                  <span>CPU Utilization</span>
                  <span style={{ fontFamily: 'var(--holo-font-mono)' }}>{health.cpu_percent}%</span>
                </div>
                <div style={{ height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${health.cpu_percent}%`, height: '100%', background: 'linear-gradient(90deg, #0066ff, var(--holo-cyan))' }} />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: 6 }}>
                  <span>Memory Consumption</span>
                  <span style={{ fontFamily: 'var(--holo-font-mono)' }}>{health.ram_used_gb} / {health.ram_total_gb} GB</span>
                </div>
                <div style={{ height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.round((health.ram_used_gb / health.ram_total_gb) * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #6366f1, #a855f7)' }} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', borderTop: '1px solid rgba(0,242,254,0.2)', paddingTop: 10 }}>
                <span style={{ color: '#94a3b8' }}>Neural Architecture:</span>
                <span style={{ color: 'var(--holo-cyan)', fontFamily: 'var(--holo-font-mono)' }}>{health.model_name} (CPU Mode)</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const TerminalLogHUDDrawer = ({ isOpen, onClose, logs }) => {
  if (!isOpen) return null;

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '750px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <Terminal size={18} /> CYBERNETIC ACTIVITY STREAM
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content" style={{ fontFamily: 'var(--holo-font-mono)', fontSize: '12px', background: '#02050f', padding: '16px' }}>
          {logs.length === 0 ? (
            <div style={{ color: '#64748b' }}>[Activity stream initialized. Ready for operations.]</div>
          ) : (
            logs.map((log, i) => (
              <div key={i} style={{ marginBottom: 6, lineHeight: 1.5 }}>
                <span style={{ color: '#475569' }}>[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                <span style={{ color: 'var(--holo-cyan)', fontWeight: 700 }}>[{log.state || 'SYS'}]</span>{' '}
                <span style={{ color: '#e2e8f0' }}>{log.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const CompanionChatDrawer = ({ isOpen, onClose, messages, onSendMessage }) => {
  const [draft, setDraft] = useState('');
  if (!isOpen) return null;

  const handleSend = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft.trim());
    setDraft('');
  };

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <MessageSquare size={18} /> COMPANION CONVERSATION
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: '280px', maxHeight: '55vh', overflowY: 'auto', paddingRight: 6 }}>
            {(!messages || messages.length === 0) ? (
              <div style={{ color: '#94a3b8', textAlign: 'center', padding: '40px 20px' }}>
                No conversation yet — say hi or tell BUGGY how your day is going!
              </div>
            ) : (
              messages.map((m, idx) => {
                const isUser = m.role === 'user';
                return (
                  <div
                    key={m.id || idx}
                    style={{
                      alignSelf: isUser ? 'flex-end' : 'flex-start',
                      maxWidth: '80%',
                      padding: '10px 14px',
                      borderRadius: isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      background: isUser ? 'rgba(0, 102, 255, 0.25)' : 'rgba(0, 242, 254, 0.1)',
                      border: `1px solid ${isUser ? 'rgba(56, 189, 248, 0.4)' : 'rgba(0, 242, 254, 0.35)'}`,
                      color: '#f8fafc',
                      fontSize: '13px',
                      lineHeight: 1.5,
                    }}
                  >
                    <div style={{ fontSize: '10px', color: 'var(--holo-cyan)', fontFamily: 'var(--holo-font-mono)', marginBottom: 4 }}>
                      {isUser ? 'YOU' : 'BUGGY'}
                      {m.mood ? ` • mood: ${m.mood}` : ''}
                    </div>
                    <div>{m.content}</div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSend} style={{ display: 'flex', gap: 8, paddingTop: 10, borderTop: '1px solid rgba(0,242,254,0.2)' }}>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Talk to BUGGY like a friend..."
              style={{
                flex: 1,
                background: 'rgba(13, 24, 54, 0.9)',
                border: '1px solid rgba(0, 242, 254, 0.35)',
                borderRadius: '20px',
                padding: '10px 16px',
                color: '#ffffff',
                fontSize: '13px',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              style={{
                background: 'linear-gradient(135deg, #0066ff, var(--holo-cyan))',
                border: 'none',
                borderRadius: '20px',
                padding: '0 18px',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              <Send size={14} /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const MemoryProfileDrawer = ({ isOpen, onClose, memories, onAddMemory, onDeleteMemory }) => {
  const [category, setCategory] = useState('profile');
  const [keyName, setKeyName] = useState('');
  const [valText, setValText] = useState('');

  if (!isOpen) return null;

  const handleAdd = (e) => {
    e.preventDefault();
    if (!keyName.trim() || !valText.trim()) return;
    onAddMemory(category, keyName.trim().toLowerCase().replace(/\s+/g, '_'), valText.trim());
    setKeyName('');
    setValText('');
  };

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <Heart size={18} /> WHAT BUGGY KNOWS ABOUT YOU
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: '13px', color: '#94a3b8' }}>
            BUGGY learns about you naturally from your conversations, and you can also teach or edit anything here.
          </div>

          <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                background: '#081026',
                color: '#e2e8f0',
                border: '1px solid rgba(0,242,254,0.3)',
                borderRadius: '8px',
                padding: '8px 10px',
                fontSize: '12px',
              }}
            >
              <option value="profile">Profile</option>
              <option value="preference">Preference</option>
              <option value="life_event">Life / Focus</option>
              <option value="relationship">Relationship</option>
              <option value="fact">Fact</option>
            </select>
            <input
              type="text"
              placeholder="Topic (e.g. name, favorite_music)"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              style={{
                flex: '1 1 160px',
                background: '#081026',
                color: '#ffffff',
                border: '1px solid rgba(0,242,254,0.3)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '12px',
              }}
            />
            <input
              type="text"
              placeholder="Detail (e.g. Guru, Lo-fi & Tamil classics)"
              value={valText}
              onChange={(e) => setValText(e.target.value)}
              style={{
                flex: '2 1 200px',
                background: '#081026',
                color: '#ffffff',
                border: '1px solid rgba(0,242,254,0.3)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '12px',
              }}
            />
            <button
              type="submit"
              style={{
                background: 'rgba(0, 242, 254, 0.15)',
                border: '1px solid var(--holo-cyan)',
                color: 'var(--holo-cyan)',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <Plus size={14} /> Teach
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '45vh', overflowY: 'auto' }}>
            {(!memories || memories.length === 0) ? (
              <div style={{ color: '#64748b', textAlign: 'center', padding: 24 }}>
                No personal memories saved yet. Tell BUGGY your name, favorite things, or what you're working on!
              </div>
            ) : (
              memories.filter((m) => m.key !== 'selected_voice_id').map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    background: 'rgba(13, 24, 54, 0.7)',
                    border: '1px solid rgba(0, 242, 254, 0.2)',
                    borderRadius: '10px',
                  }}
                >
                  <div>
                    <span style={{ fontSize: '10px', fontFamily: 'var(--holo-font-mono)', color: 'var(--holo-cyan)', textTransform: 'uppercase', marginRight: 8 }}>
                      [{m.category}]
                    </span>
                    <span style={{ fontWeight: 600, color: '#cbd5e1', fontSize: '13px' }}>{m.key.replace(/_/g, ' ')}: </span>
                    <span style={{ color: '#ffffff', fontSize: '13px' }}>{m.value}</span>
                  </div>
                  <button
                    onClick={() => onDeleteMemory(m.id)}
                    style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                    title="Forget this memory"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const FilesDrawer = ({
  isOpen,
  onClose,
  onRunGoal,
  onActivityStart,
  onActivitySuccess,
  onActivityError,
}) => {
  const [permittedDirs, setPermittedDirs] = useState([]);
  const [selectedDir, setSelectedDir] = useState('');
  const [inspection, setInspection] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const loadInspection = async (path = null) => {
    setErrorMsg('');
    if (onActivityStart) {
      onActivityStart(path ? `Inspecting ${path}...` : 'Inspecting workspace files...');
    }
    try {
      const data = await ToolsAPI.inspectDirectory(path);
      setPermittedDirs(data.permitted_directories || []);
      setInspection(data.inspection);
      if (data.inspection?.path) setSelectedDir(data.inspection.path);
      if (onActivitySuccess) {
        onActivitySuccess(
          data.inspection
            ? `Indexed ${data.inspection.total_files} files in workspace.`
            : 'Workspace inspection complete.'
        );
      }
    } catch (e) {
      const msg = e?.response?.data?.detail || 'Could not inspect directory.';
      setErrorMsg(msg);
      if (onActivityError) onActivityError(msg, () => loadInspection(path));
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSearchResults(null);
      loadInspection();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const query = searchQuery.trim();
    setErrorMsg('');
    if (onActivityStart) onActivityStart(`Searching files for "${query}"...`);
    try {
      const res = await ToolsAPI.searchFiles(query, selectedDir || null);
      setSearchResults(res);
      if (onActivitySuccess) {
        onActivitySuccess(`Found ${res.count || 0} matches for "${query}".`);
      }
    } catch (e) {
      const msg = e?.response?.data?.detail || 'Search failed.';
      setErrorMsg(msg);
      if (onActivityError) onActivityError(msg);
    }
  };

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <Folder size={18} /> PERMITTED FILES &amp; WORKSPACES
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {permittedDirs.map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => loadInspection(dir)}
                style={{
                  background: selectedDir === dir ? 'rgba(0, 229, 255, 0.2)' : 'rgba(6, 20, 38, 0.9)',
                  border: `1px solid ${selectedDir === dir ? '#00E5FF' : 'rgba(0, 229, 255, 0.3)'}`,
                  color: '#EAF8FF',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  fontSize: '11px',
                  fontFamily: 'var(--holo-font-mono)',
                  cursor: 'pointer',
                }}
              >
                {dir}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search permitted files (e.g. .py, .java, report)..."
              style={{
                flex: 1,
                background: '#061426',
                color: '#EAF8FF',
                border: '1px solid rgba(0, 229, 255, 0.35)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '12.5px',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              style={{
                background: 'rgba(0, 229, 255, 0.16)',
                border: '1px solid #00E5FF',
                color: '#EAF8FF',
                borderRadius: '8px',
                padding: '0 14px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Search size={14} /> Search
            </button>
            <button
              type="button"
              onClick={() => {
                onRunGoal('BUGGY, clean up my Downloads folder');
                onClose();
              }}
              style={{
                background: 'rgba(0, 140, 255, 0.25)',
                border: '1px solid #008CFF',
                color: '#EAF8FF',
                borderRadius: '8px',
                padding: '0 12px',
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              Preview Clean Downloads
            </button>
          </form>

          {errorMsg && <div style={{ color: '#FF4565', fontSize: '12px' }}>{errorMsg}</div>}

          {searchResults ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: '42vh', overflowY: 'auto' }}>
              <div style={{ fontSize: '12px', color: '#00E5FF', fontFamily: 'var(--holo-font-mono)' }}>
                Found {searchResults.count} matches for &ldquo;{searchResults.query}&rdquo;
              </div>
              {searchResults.matches.map((m, idx) => (
                <div key={idx} style={{ padding: '8px 12px', background: 'rgba(6, 20, 38, 0.85)', border: '1px solid rgba(0, 229, 255, 0.2)', borderRadius: '8px', fontSize: '12px' }}>
                  <div style={{ fontWeight: 600, color: '#EAF8FF' }}>{m.name}</div>
                  <div style={{ fontSize: '11px', color: '#9CB7CC', fontFamily: 'var(--holo-font-mono)' }}>{m.path}</div>
                </div>
              ))}
            </div>
          ) : inspection && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 16, fontSize: '12px', color: '#9CB7CC', fontFamily: 'var(--holo-font-mono)' }}>
                <span>Files: {inspection.total_files}</span>
                <span>Folders: {inspection.total_subdirectories}</span>
                <span>Size: {inspection.total_size_mb} MB</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ background: 'rgba(6, 20, 38, 0.85)', border: '1px solid rgba(0, 229, 255, 0.2)', borderRadius: '8px', padding: 12 }}>
                  <div style={{ fontSize: '11px', color: '#00E5FF', marginBottom: 6 }}>SUBDIRECTORIES</div>
                  {inspection.subdirectories.length === 0 ? (
                    <div style={{ fontSize: '12px', color: '#607D95' }}>None</div>
                  ) : (
                    inspection.subdirectories.map((d) => (
                      <div key={d} style={{ fontSize: '12px', color: '#EAF8FF', marginBottom: 3 }}>{d}</div>
                    ))
                  )}
                </div>
                <div style={{ background: 'rgba(6, 20, 38, 0.85)', border: '1px solid rgba(0, 229, 255, 0.2)', borderRadius: '8px', padding: 12 }}>
                  <div style={{ fontSize: '11px', color: '#00E5FF', marginBottom: 6 }}>FILES SAMPLE</div>
                  {inspection.sample_files.length === 0 ? (
                    <div style={{ fontSize: '12px', color: '#607D95' }}>None</div>
                  ) : (
                    inspection.sample_files.map((f) => (
                      <div key={f} style={{ fontSize: '12px', color: '#EAF8FF', marginBottom: 3 }}>{f}</div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AppsDrawer = ({
  isOpen,
  onClose,
  onActivityStart,
  onActivitySuccess,
  onActivityError,
}) => {
  const [allowlisted, setAllowlisted] = useState([]);
  const [running, setRunning] = useState([]);
  const [statusText, setStatusText] = useState('');
  const [statusTone, setStatusTone] = useState('ok');

  const loadApps = async () => {
    try {
      const data = await ToolsAPI.getAppsOverview();
      setAllowlisted(data.allowlisted_apps || []);
      setRunning(data.running_processes || []);
    } catch (e) {
      setStatusTone('err');
      setStatusText('Failed to query Windows applications.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setStatusText('');
      setStatusTone('ok');
      loadApps();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLaunch = async (appName) => {
    setStatusTone('ok');
    setStatusText(`Opening ${appName}...`);
    if (onActivityStart) onActivityStart(`Opening ${appName}...`);
    try {
      const res = await ToolsAPI.launchApp(appName);
      const doneMsg = res.message || `Launched ${appName}.`;
      setStatusTone('ok');
      setStatusText(doneMsg);
      if (onActivitySuccess) onActivitySuccess(doneMsg);
      loadApps();
    } catch (e) {
      const errMsg = e?.response?.data?.detail || `Failed to launch ${appName}.`;
      setStatusTone('err');
      setStatusText(errMsg);
      if (onActivityError) onActivityError(errMsg, () => handleLaunch(appName));
    }
  };

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <LayoutGrid size={18} /> APPROVED WINDOWS APPLICATIONS
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: '12px', color: '#9CB7CC' }}>
            Only allowlisted applications can be launched autonomously (Level 1 permission) with PID verification.
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {allowlisted.map((app) => (
              <button
                key={app}
                type="button"
                onClick={() => handleLaunch(app)}
                style={{
                  background: 'rgba(6, 20, 38, 0.9)',
                  border: '1px solid rgba(0, 229, 255, 0.38)',
                  color: '#EAF8FF',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <Rocket size={13} color="#00E5FF" /> {app}
              </button>
            ))}
          </div>

          {statusText && (
            <div
              style={{
                fontSize: '12px',
                color: statusTone === 'err' ? '#FF4565' : '#20E58A',
                fontFamily: 'var(--holo-font-mono)',
              }}
            >
              {statusText}
            </div>
          )}

          <div>
            <div style={{ fontSize: '11.5px', color: '#00E5FF', marginBottom: 8, fontFamily: 'var(--holo-font-mono)' }}>
              TOP ACTIVE PROCESSES ({running.length})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, maxHeight: '34vh', overflowY: 'auto' }}>
              {running.map((p) => (
                <div key={p.pid} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', background: 'rgba(6, 20, 38, 0.85)', borderRadius: '6px', fontSize: '11.5px', fontFamily: 'var(--holo-font-mono)' }}>
                  <span style={{ color: '#EAF8FF' }}>{p.name}</span>
                  <span style={{ color: '#9CB7CC' }}>{p.memory_mb} MB</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsDrawer = ({
  isOpen,
  onClose,
  companyMode,
  onToggleCompanyMode,
  health,
  onOpenVoiceStudio,
}) => {
  if (!isOpen) return null;

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <Sliders size={18} /> BUGGY SETTINGS &amp; SAFETY
          </h2>
          <button className="holo-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="holo-modal-content" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'rgba(6, 20, 38, 0.85)', border: '1px solid rgba(0, 229, 255, 0.25)', borderRadius: '10px' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: '#EAF8FF' }}>Proactive Companion Check-ins</div>
              <div style={{ fontSize: '11.5px', color: '#9CB7CC' }}>Gentle check-in when idle in Company Mode</div>
            </div>
            <button
              type="button"
              onClick={onToggleCompanyMode}
              style={{
                background: companyMode ? 'rgba(32, 229, 138, 0.2)' : 'rgba(96, 125, 149, 0.2)',
                border: `1px solid ${companyMode ? '#20E58A' : '#607D95'}`,
                color: companyMode ? '#20E58A' : '#9CB7CC',
                borderRadius: '8px',
                padding: '6px 14px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {companyMode ? 'ENABLED' : 'PAUSED'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'rgba(6, 20, 38, 0.85)', border: '1px solid rgba(0, 229, 255, 0.25)', borderRadius: '10px' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: '#EAF8FF' }}>AI Voice Synthesis Studio</div>
              <div style={{ fontSize: '11.5px', color: '#9CB7CC' }}>Browse neural voices, preview, and set speed/pitch</div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenVoiceStudio();
              }}
              style={{
                background: 'rgba(0, 229, 255, 0.16)',
                border: '1px solid #00E5FF',
                color: '#00E5FF',
                borderRadius: '8px',
                padding: '6px 14px',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Open Studio
            </button>
          </div>

          <div style={{ padding: '12px 14px', background: 'rgba(6, 20, 38, 0.85)', border: '1px solid rgba(0, 229, 255, 0.25)', borderRadius: '10px', fontSize: '12px', color: '#9CB7CC', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ color: '#EAF8FF', fontWeight: 600 }}>Local Model &amp; Security Policy</div>
            <div>Active LLM: <span style={{ color: '#00E5FF', fontFamily: 'var(--holo-font-mono)' }}>{health?.model_name || 'qwen3:4b'}</span> ({health?.ollama_online ? 'Online' : 'Offline — Fallback Ready'})</div>
            <div>Execution Guard: Deterministic Tool Registry + 3-Tier Permission Engine (No arbitrary shell execution)</div>
          </div>
        </div>
      </div>
    </div>
  );
};
