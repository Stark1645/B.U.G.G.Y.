import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
} from 'lucide-react';
import BuggyEmblem from './BuggyEmblem';
import { AI_STATES, CALM_SPEC_BARS, useAIState } from '../context/AIStateContext';

const WAVE_INDICES = [2, 5, 8, 10, 13, 16];

const FloatingAssistant = ({
  agentState: agentStateProp,
  isListening: isListeningProp,
  isSpeaking: isSpeakingProp,
  onToggleMic,
  currentTask,
  transcript,
  statusMessage,
  onExpandToFullscreen,
  onEmergencyStop,
  onSubmitCommand,
}) => {
  const aiCtx = useAIState();
  const [inputVal, setInputVal] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const inputRef = useRef(null);

  const canonicalState = aiCtx.aiState || agentStateProp || AI_STATES.IDLE;
  const isListening = isListeningProp ?? aiCtx.isListening ?? false;
  const isSpeaking = isSpeakingProp ?? aiCtx.isSpeaking ?? false;
  const statusTitle = aiCtx.aiStatusText || canonicalState;
  const specBars = Array.isArray(aiCtx.specBars) ? aiCtx.specBars : CALM_SPEC_BARS;

  const displayStatus =
    isListening && transcript
      ? `"${transcript}"`
      : currentTask && !['COMPLETED', 'FAILED', 'CANCELLED'].includes(currentTask.state)
        ? currentTask.original_goal
        : aiCtx.activityDescription || statusMessage || 'Ready whenever you need me.';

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

  const handleDragMouseDown = (e) => {
    if (e.button !== 0) return;
    const interactive = e.target.closest('button, input, a, .holo-island-no-drag');
    if (interactive) return;
    if (window.pywebview?.api?.start_drag) {
      window.pywebview.api.start_drag();
    }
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

  const stateModifier = `state-${canonicalState.toLowerCase()}`;
  const isPywebviewDesktop = Boolean(typeof window !== 'undefined' && window.pywebview);

  return (
    <div
      className={`holo-island-shell ${isExpanded ? 'expanded' : 'compact'} ${
        isPywebviewDesktop ? 'desktop-native' : 'browser-preview'
      } ${stateModifier}`}
      onMouseDown={handleDragMouseDown}
    >
      {/* Dynamic Island Main Capsule Row */}
      <div className="holo-island-pill-row">
        <button
          type="button"
          className="holo-island-orb-btn holo-island-no-drag"
          onClick={onToggleMic}
          title={isListening ? 'Pause microphone' : 'Activate voice command'}
        >
          <BuggyEmblem
            size={36}
            aiState={canonicalState}
            audioLevel={aiCtx.audioLevel || 0}
          />
        </button>

        <div
          className="holo-island-center"
          onClick={toggleExpandTray}
          title="Drag island to move, or click to open command bar"
        >
          <div className="holo-island-top-line">
            <span className={`holo-island-dot ${stateModifier}`} />
            <span className="holo-island-label">{statusTitle}</span>
            <span className="holo-island-wave" aria-hidden="true">
              {WAVE_INDICES.map((barIdx, i) => (
                <span
                  key={i}
                  style={{
                    height: `${
                      isListening || isSpeaking
                        ? Math.max(3, Math.min(13, Math.round((specBars[barIdx] || 6) * 0.34)))
                        : 4
                    }px`,
                  }}
                />
              ))}
            </span>
          </div>
          <div className="holo-island-subtitle">{displayStatus}</div>
        </div>

        <div
          className="holo-island-actions holo-island-no-drag"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className={`holo-island-btn ${isListening ? 'mic-active' : ''}`}
            onClick={onToggleMic}
            title={isListening ? 'Pause microphone' : 'Talk to BUGGY'}
          >
            {isListening ? <Mic size={13} /> : <MicOff size={13} />}
          </button>

          <button
            type="button"
            className={`holo-island-btn ${isExpanded ? 'active' : ''}`}
            onClick={toggleExpandTray}
            title={isExpanded ? 'Collapse Dynamic Island' : 'Type command or inspect status'}
          >
            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          <button
            type="button"
            className="holo-island-btn expand"
            onClick={handleFullscreen}
            title="Expand to Full-Screen Holographic HUD"
          >
            <Maximize2 size={13} />
          </button>

          <button
            type="button"
            className="holo-island-btn stop"
            onClick={onEmergencyStop}
            title="Stop active task & speech"
          >
            <ShieldAlert size={13} />
          </button>
        </div>
      </div>

      {/* Expandable Dynamic Island Quick-Command Drawer */}
      {isExpanded && (
        <div
          className="holo-island-drawer holo-island-no-drag"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <form className="holo-floating-input-bar" onSubmit={handleSend}>
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask BUGGY or issue a command..."
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              className="holo-floating-input"
            />
            <button type="submit" className="holo-floating-send-btn" title="Send">
              <Send size={13} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default FloatingAssistant;
