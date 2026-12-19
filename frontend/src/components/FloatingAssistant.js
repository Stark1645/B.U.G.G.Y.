import React, { useEffect, useRef, useState } from 'react';
import {
  FolderSearch,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Power,
  Send,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  VolumeX,
  X,
} from 'lucide-react';
import BuggyEmblem from './BuggyEmblem';
import VolumetricEnergySphere from './VolumetricEnergySphere';
import {
  AI_STATES,
  AI_STATUS_TEXT,
  CALM_SPEC_BARS,
  DEFAULT_ACTIVITY_TEXT,
  useAIState,
} from '../context/AIStateContext';

const WAVE_BINS = [2, 5, 8, 11, 14, 17, 13, 9, 6];
const QUICK_CHIPS = [
  { label: 'Vibe', prompt: 'Hey BUGGY, how is the vibe today?', icon: Sparkles },
  { label: 'Workspace', prompt: 'BUGGY, inspect my project workspace', icon: FolderSearch },
  { label: 'Clean', prompt: 'BUGGY, clean up my Downloads folder', icon: Terminal },
];

// Radial lower-semicircle arc offsets (px relative to orb center)
const ARC_POSITIONS = [
  { x: -82, y: 24 },   // Mic
  { x: -46, y: 68 },   // Chat
  { x: 0, y: 84 },     // Fullscreen HUD
  { x: 46, y: 68 },    // Settings
  { x: 82, y: 24 },    // Power / Stop
];

const FloatingAssistant = ({
  agentState: agentStateProp,
  isListening: isListeningProp,
  isSpeaking: isSpeakingProp,
  onToggleMic,
  currentTask,
  transcript,
  statusMessage,
  onExpandToFullscreen,
  onOpenSettings,
  onEmergencyStop,
  onSubmitCommand,
  audioAnalyser = null,
  subtitle = null,
}) => {
  const aiCtx = useAIState();
  const [inputVal, setInputVal] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const inputRef = useRef(null);

  const isListening = isListeningProp ?? aiCtx.isListening ?? false;
  const isSpeaking = isSpeakingProp ?? aiCtx.isSpeaking ?? false;
  const canonicalState =
    agentStateProp ??
    (isSpeaking
      ? AI_STATES.SPEAKING
      : isListening
        ? AI_STATES.LISTENING
        : aiCtx.aiState || AI_STATES.IDLE);

  const statusTitle =
    canonicalState === AI_STATES.IDLE
      ? AI_STATUS_TEXT[AI_STATES.IDLE]
      : agentStateProp && agentStateProp !== aiCtx.aiState
        ? AI_STATUS_TEXT[canonicalState] || canonicalState
        : aiCtx.aiStatusText || canonicalState;

  const specBars = Array.isArray(aiCtx.specBars) ? aiCtx.specBars : CALM_SPEC_BARS;
  const audioLevel = aiCtx.audioLevel || 0;
  const isAudioDriven = isListening || isSpeaking;
  const isProcessing =
    canonicalState === AI_STATES.THINKING || canonicalState === AI_STATES.EXECUTING;
  const isActive =
    isListening ||
    isSpeaking ||
    isProcessing ||
    canonicalState === AI_STATES.ERROR ||
    canonicalState === AI_STATES.COMPLETED;

  const displayStatus =
    isListening && transcript
      ? `"${transcript}"`
      : currentTask && !['COMPLETED', 'FAILED', 'CANCELLED'].includes(currentTask.state)
        ? currentTask.original_goal
        : aiCtx.activityDescription ||
          statusMessage ||
          DEFAULT_ACTIVITY_TEXT[AI_STATES.IDLE];

  const stateModifier = `state-${canonicalState.toLowerCase()}`;
  const isPywebviewDesktop = Boolean(typeof window !== 'undefined' && window.pywebview);

  useEffect(() => {
    if (!isPywebviewDesktop || typeof document === 'undefined') return undefined;
    document.documentElement.classList.add('holo-transparent-root');
    document.body.classList.add('holo-transparent-root');
    return () => {
      document.documentElement.classList.remove('holo-transparent-root');
      document.body.classList.remove('holo-transparent-root');
    };
  }, [isPywebviewDesktop]);

  useEffect(() => {
    if (isExpanded) {
      const timer = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isExpanded]);

  const toggleExpandTray = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    if (window.pywebview?.api?.resize_island) {
      window.pywebview.api.resize_island(next);
    }
  };

  const handleRecenter = (e) => {
    e.stopPropagation();
    if (window.pywebview?.api?.recenter_island) {
      window.pywebview.api.recenter_island(isExpanded);
    }
  };

  const handleDragMouseDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, input, a, form, .holo-orb-no-drag')) return;
    if (window.pywebview?.api?.start_drag) {
      window.pywebview.api.start_drag();
    }
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    toggleExpandTray();
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    if (onSubmitCommand) onSubmitCommand(inputVal.trim());
    setInputVal('');
  };

  const handleFullscreen = () => {
    setIsExpanded(false);
    if (onExpandToFullscreen) onExpandToFullscreen();
  };

  const handleOpenSettings = () => {
    setIsExpanded(false);
    if (onOpenSettings) {
      onOpenSettings();
    } else if (onExpandToFullscreen) {
      onExpandToFullscreen();
    }
  };

  const showRadialArc = isHovered || isExpanded;
  const hasActiveSubtitle = Boolean(subtitle && subtitle.text);
  const showWhisper = !isExpanded && (hasActiveSubtitle || isActive || isHovered);

  const arcButtons = [
    {
      key: 'mic',
      label: isListening ? 'Pause mic' : 'Talk to BUGGY',
      onClick: onToggleMic,
      className: `holo-orb-arc-btn ${isListening ? 'mic-active' : ''}`,
      icon: isListening ? <Mic size={13} /> : <MicOff size={13} />,
    },
    {
      key: 'chat',
      label: isExpanded ? 'Hide chat' : 'Type command',
      onClick: toggleExpandTray,
      className: `holo-orb-arc-btn ${isExpanded ? 'active' : ''}`,
      icon: isExpanded ? <X size={13} /> : <MessageSquare size={13} />,
    },
    {
      key: 'hud',
      label: 'Full HUD',
      onClick: handleFullscreen,
      className: 'holo-orb-arc-btn hud',
      icon: <Maximize2 size={13} />,
    },
    {
      key: 'settings',
      label: 'Settings',
      onClick: handleOpenSettings,
      className: 'holo-orb-arc-btn',
      icon: <SlidersHorizontal size={13} />,
    },
    {
      key: 'power',
      label: 'Stop',
      onClick: onEmergencyStop,
      className: 'holo-orb-arc-btn power',
      icon: <Power size={13} />,
    },
  ];

  return (
    <div
      className={`holo-orb-shell ${isExpanded ? 'expanded' : 'compact'} ${
        showRadialArc ? 'show-arc' : ''
      } ${isPywebviewDesktop ? 'desktop-native' : 'browser-preview'} ${stateModifier}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onMouseDown={handleDragMouseDown}
      onDoubleClick={handleRecenter}
      onContextMenu={handleContextMenu}
      title="Drag outer aura to move · Click robot to talk · Right-click to type · Double-click to snap"
    >
      {/* Pure Borderless Robot + Swirling 3D Atom/Energy Sphere */}
      <div className="holo-orb-core">
        <VolumetricEnergySphere
          audioAnalyser={audioAnalyser}
          aiState={canonicalState}
          isSpeaking={isSpeaking}
          isListening={isListening}
          compact
        />

        <span className="holo-orb-state-ring" aria-hidden="true" />

        <button
          type="button"
          className="holo-orb-robo-btn holo-orb-no-drag"
          onClick={onToggleMic}
          title={isListening ? 'Pause microphone' : 'Click to talk to BUGGY'}
          aria-label="BUGGY floating assistant microphone trigger"
        >
          <BuggyEmblem
            size={88}
            aiState={canonicalState}
            audioLevel={audioLevel}
          />
        </button>

        {/* Radial Hover Control Arc */}
        <div
          className={`holo-orb-arc holo-orb-no-drag ${showRadialArc ? 'visible' : ''}`}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {arcButtons.map((btn, idx) => {
            const pos = ARC_POSITIONS[idx];
            return (
              <button
                key={btn.key}
                type="button"
                className={btn.className}
                onClick={btn.onClick}
                title={btn.label}
                aria-label={btn.label}
                style={{
                  '--arc-x': `${pos.x}px`,
                  '--arc-y': `${pos.y}px`,
                  '--arc-delay': `${idx * 28}ms`,
                }}
              >
                {btn.icon}
              </button>
            );
          })}
        </div>
      </div>

      {/* Auto-Whisper Frameless Status / Volume-Aware Multi-Line Subtitles */}
      {showWhisper && (
        <div
          className={`holo-orb-whisper ${stateModifier} ${
            hasActiveSubtitle ? 'subtitle-active' : ''
          } ${subtitle?.mode === 'subtitle' ? 'quiet-mode' : ''}`}
          aria-live="polite"
        >
          <div className="holo-orb-whisper-top">
            {subtitle?.mode === 'subtitle' ? (
              <VolumeX size={11} className="holo-orb-subtitle-icon" />
            ) : (
              <span className={`holo-orb-dot ${stateModifier}`} />
            )}
            <span className="holo-orb-whisper-title">
              {subtitle?.mode === 'subtitle'
                ? subtitle.isMuted
                  ? 'MUTED · SUBTITLES'
                  : `SUBTITLES · VOL ${subtitle.volumePercent ?? 0}%`
                : statusTitle}
            </span>
            {(isAudioDriven || isProcessing) && (
              <span
                className={`holo-orb-wave ${isAudioDriven ? 'active' : 'processing'}`}
                aria-hidden="true"
              >
                {WAVE_BINS.map((binIdx, i) => {
                  const level = Math.max(
                    0.24,
                    Math.min(1, ((specBars[binIdx] || 5) + audioLevel * 14) / 22)
                  );
                  return (
                    <span
                      key={i}
                      className="holo-orb-wave-bar"
                      style={{
                        '--bar-scale': level.toFixed(3),
                        '--proc-delay': `${(i * 0.08).toFixed(2)}s`,
                      }}
                    />
                  );
                })}
              </span>
            )}
          </div>
          {(hasActiveSubtitle || isActive) && (
            <div className={`holo-orb-whisper-text ${hasActiveSubtitle ? 'multiline' : ''}`}>
              {hasActiveSubtitle ? subtitle.text : displayStatus}
            </div>
          )}
        </div>
      )}

      {/* Compact Translucent Command Dock (only when Chat button or Right-Click is active) */}
      {isExpanded && (
        <div
          className="holo-orb-drawer holo-orb-no-drag"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="holo-orb-chips">
            {QUICK_CHIPS.map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.label}
                  type="button"
                  className="holo-orb-chip"
                  onClick={() => onSubmitCommand && onSubmitCommand(chip.prompt)}
                >
                  <Icon size={11} />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
          <form className="holo-orb-input-bar" onSubmit={handleSend}>
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask BUGGY anything..."
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              className="holo-orb-input"
            />
            <button type="submit" className="holo-orb-send-btn" title="Send">
              <Send size={13} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default FloatingAssistant;
