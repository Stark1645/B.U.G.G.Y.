import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  MinusCircle,
  Calendar,
  FileText,
  Code2,
  MessageSquare,
  Bell,
  Play,
  Pause,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { CALM_SPEC_BARS, useAIState } from '../context/AIStateContext';

const RightInfoPanel = ({
  backendOnline,
  ollamaOnline,
  voiceInputSupported,
  companyMode,
  shortDate,
  activeTaskCount,
  projectFocusCount,
  chatTurnsCount,
  memoriesCount,
  specBars,
  isSpeaking,
  hasSpokenMessage,
  onOpenTasks,
  onOpenMemory,
  onOpenChat,
  onPlayPauseVoice,
  onOpenVoiceStudio,
}) => {
  const aiCtx = useAIState();
  const effectiveBars =
    Array.isArray(specBars) && specBars.length
      ? specBars
      : aiCtx.specBars || CALM_SPEC_BARS;
  const activeSpeaking = isSpeaking ?? aiCtx.isSpeaking;
  const activeListening = aiCtx.isListening;
  const isPreparingVoice = aiCtx.isPreparingVoice;
  const audioLive = activeSpeaking || activeListening;

  const voiceHeaderText = activeSpeaking
    ? 'Voice Output Active'
    : isPreparingVoice
      ? 'Preparing Voice Response...'
      : activeListening
        ? 'Microphone Input Active'
        : hasSpokenMessage
          ? 'Voice Idle — Click ▶ to speak'
          : 'Voice Idle';
  const renderCapStatus = (state) => {
    // state: 'active' | 'inactive' | 'error'
    if (state === 'active') return <CheckCircle2 size={13} color="#20E58A" />;
    if (state === 'error') return <AlertCircle size={13} color="#FF4565" />;
    return <MinusCircle size={13} color="#607D95" />;
  };

  const overallColor = !backendOnline
    ? '#FF4565'
    : ollamaOnline
    ? '#20E58A'
    : '#FFC857';
  const overallLabel = !backendOnline
    ? 'Offline'
    : ollamaOnline
    ? 'Online'
    : 'Fallback';

  return (
    <div className="cyber-side-col">
      {/* AI Status */}
      <section className="cyber-card">
        <div className="cyber-card-header">
          <h3 className="cyber-card-title">AI STATUS</h3>
          <span className="ai-status-pill" style={{ color: overallColor }}>
            <span
              className="ai-status-dot"
              style={{
                backgroundColor: overallColor,
                boxShadow: `0 0 8px ${overallColor}`,
              }}
            />
            {overallLabel}
          </span>
        </div>

        <div className="ai-status-list">
          <div className="ai-status-item">
            {renderCapStatus(voiceInputSupported || backendOnline ? 'active' : 'inactive')}
            <span>Voice Control</span>
          </div>
          <div className="ai-status-item">
            {renderCapStatus(backendOnline ? 'active' : 'error')}
            <span>System Control</span>
          </div>
          <div className="ai-status-item">
            {renderCapStatus(
              !backendOnline ? 'error' : companyMode && ollamaOnline ? 'active' : companyMode ? 'active' : 'inactive'
            )}
            <span>Companion Mode</span>
          </div>
          <div className="ai-status-item">
            {renderCapStatus(backendOnline ? 'active' : 'error')}
            <span>Task Automation</span>
          </div>
          <div className="ai-status-item">
            {renderCapStatus(backendOnline ? 'active' : 'error')}
            <span>Persistent Memory</span>
          </div>
        </div>
      </section>

      {/* Today */}
      <section className="cyber-card">
        <div className="cyber-card-header">
          <h3 className="cyber-card-title">
            <Calendar size={14} color="#00E5FF" /> TODAY
          </h3>
          <span style={{ fontSize: '11px', color: '#9CB7CC' }}>{shortDate}</span>
        </div>

        <div className="today-list">
          <div className="today-row" onClick={onOpenTasks}>
            <span className="today-row-left">
              <FileText size={13} color="#00E5FF" /> Active Tasks
            </span>
            <span className="today-count">{activeTaskCount}</span>
          </div>
          <div className="today-row" onClick={onOpenMemory}>
            <span className="today-row-left">
              <Code2 size={13} color="#00E5FF" /> Project Focus
            </span>
            <span className="today-count">{projectFocusCount}</span>
          </div>
          <div className="today-row" onClick={onOpenChat}>
            <span className="today-row-left">
              <MessageSquare size={13} color="#00E5FF" /> Chat Turns
            </span>
            <span className="today-count">{chatTurnsCount}</span>
          </div>
          <div className="today-row" onClick={onOpenMemory}>
            <span className="today-row-left">
              <Bell size={13} color="#00E5FF" /> Memories
            </span>
            <span className="today-count">{memoriesCount}</span>
          </div>
        </div>
      </section>

      {/* Audio / Voice Playback Panel */}
      <section className="cyber-card audio-card">
        <div style={{ fontSize: '10.5px', color: audioLive ? '#00E5FF' : '#607D95', textAlign: 'center', fontFamily: 'var(--holo-font-mono)' }}>
          {voiceHeaderText}
        </div>

        <div className="audio-spectrum-row">
          {effectiveBars.map((h, i) => (
            <div
              key={i}
              className="audio-spec-bar"
              style={{
                height: `${audioLive ? h : Math.min(12, Math.max(4, Math.round(h * 0.45)))}px`,
                opacity: audioLive ? 1 : 0.42,
              }}
            />
          ))}
        </div>

        <div className="audio-controls-row">
          <button type="button" className="audio-ctrl-btn" onClick={onOpenVoiceStudio} title="Voice Studio">
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            className="audio-play-circle"
            onClick={onPlayPauseVoice}
            title={activeSpeaking ? 'Stop speech' : 'Speak BUGGY message'}
          >
            {activeSpeaking ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: 2 }} />}
          </button>
          <button type="button" className="audio-ctrl-btn" onClick={onOpenVoiceStudio} title="Switch AI Voice">
            <SkipForward size={15} />
          </button>
        </div>
      </section>
    </div>
  );
};

export default RightInfoPanel;
