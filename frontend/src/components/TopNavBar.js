import React from 'react';
import {
  Mic,
  MicOff,
  Wifi,
  WifiOff,
  BatteryCharging,
  Battery,
  Minimize2,
  Maximize2,
  ShieldAlert,
} from 'lucide-react';
import BuggyEmblem from './BuggyEmblem';
import { CALM_SPEC_BARS, useAIState } from '../context/AIStateContext';

const WING_INDICES_LEFT = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const WING_INDICES_RIGHT = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const IDLE_WING_BARS = [4, 5, 7, 6, 8, 6, 7, 5, 4];

const TopNavBar = ({
  voiceStatus,
  isListening,
  isSpeaking,
  specBars,
  onToggleListening,
  networkOnline,
  batteryPercent,
  batteryPlugged,
  formattedTime,
  formattedDate,
  isFloating,
  onToggleFloat,
  onEmergencyStop,
}) => {
  const aiCtx = useAIState();
  const effectiveState = voiceStatus || aiCtx.aiState || 'IDLE';
  const effectiveLabel =
    aiCtx.aiStatusText ||
    (effectiveState === 'IDLE'
      ? 'BUGGY IS READY'
      : effectiveState === 'ERROR'
        ? 'ERROR'
        : `${effectiveState}...`);
  const effectiveBars =
    Array.isArray(specBars) && specBars.length
      ? specBars
      : aiCtx.specBars || CALM_SPEC_BARS;
  const activeListening = isListening ?? aiCtx.isListening;
  const activeSpeaking = isSpeaking ?? aiCtx.isSpeaking;

  const statusClass =
    effectiveState === 'LISTENING'
      ? 'voice-listening'
      : effectiveState === 'THINKING'
        ? 'voice-thinking'
        : effectiveState === 'SPEAKING'
          ? 'voice-speaking'
          : effectiveState === 'EXECUTING'
            ? 'voice-executing'
            : effectiveState === 'ERROR'
              ? 'voice-error'
              : 'voice-idle';

  return (
    <header className="cyber-topbar">
      {/* Left: BUGGY Logo, Name & Subtitle */}
      <div className="cyber-brand">
        <div className="cyber-brand-badge">
          <BuggyEmblem
            size={30}
            aiState={effectiveState}
            audioLevel={aiCtx.audioLevel || 0}
          />
        </div>
        <div>
          <div className="cyber-brand-title">BUGGY</div>
          <div className="cyber-brand-sub">PERSONAL AI AGENT</div>
        </div>
      </div>

      {/* Center: Prominent Voice Interaction Indicator + Live Waveform */}
      <div className="cyber-listen-center">
        <div className="cyber-wave-wing" aria-hidden="true">
          {WING_INDICES_LEFT.map((idx, i) => (
            <span
              key={i}
              style={{
                height: `${
                  activeListening || activeSpeaking
                    ? Math.max(4, Math.min(20, (effectiveBars[idx] || IDLE_WING_BARS[i]) * 0.48))
                    : IDLE_WING_BARS[i]
                }px`,
              }}
            />
          ))}
        </div>

        <button
          type="button"
          className={`cyber-listen-pill ${statusClass}`}
          onClick={onToggleListening}
          title={activeListening ? 'Listening — click to pause mic' : 'Click to activate microphone'}
        >
          <div className={`cyber-listen-mic-circle ${activeListening ? 'active' : ''}`}>
            {activeListening ? <Mic size={15} /> : <MicOff size={15} />}
          </div>
          <span className="cyber-listen-text">{effectiveLabel}</span>
        </button>

        <div className="cyber-wave-wing" aria-hidden="true">
          {WING_INDICES_RIGHT.map((idx, i) => (
            <span
              key={i}
              style={{
                height: `${
                  activeListening || activeSpeaking
                    ? Math.max(4, Math.min(20, (effectiveBars[idx] || IDLE_WING_BARS[i]) * 0.48))
                    : IDLE_WING_BARS[i]
                }px`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Right: Real Network/Battery, Clock/Date, FLOAT & STOP */}
      <div className="cyber-topright">
        <div className="cyber-telemetry-mini">
          <span title={networkOnline ? 'Network Connected' : 'Network Offline'}>
            {networkOnline ? (
              <Wifi size={15} color="#00E5FF" />
            ) : (
              <WifiOff size={15} color="#607D95" />
            )}
          </span>

          {batteryPercent !== null && (
            <span
              style={{ display: 'flex', alignItems: 'center', gap: 4 }}
              title={batteryPlugged ? 'Charging' : 'On Battery'}
            >
              {batteryPlugged ? (
                <BatteryCharging size={15} color="#20E58A" />
              ) : (
                <Battery size={15} color="#00E5FF" />
              )}
              {batteryPercent}%
            </span>
          )}
        </div>

        <div className="cyber-clock">
          <div className="cyber-clock-time">{formattedTime}</div>
          <div className="cyber-clock-date">{formattedDate}</div>
        </div>

        <button
          type="button"
          className={`cyber-top-btn ${isFloating ? 'active' : ''}`}
          onClick={onToggleFloat}
          title="Switch to Top Dynamic Island Mode"
        >
          {isFloating ? <Maximize2 size={12} /> : <Minimize2 size={12} />}
          <span>FLOAT</span>
        </button>

        <button
          type="button"
          className="cyber-stop-btn"
          onClick={onEmergencyStop}
          title="Stop active task, speech, and mic without closing BUGGY"
        >
          <ShieldAlert size={12} />
          <span>STOP</span>
        </button>
      </div>
    </header>
  );
};

export default TopNavBar;
