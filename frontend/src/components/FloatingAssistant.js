import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  FolderSearch,
  Maximize2,
  Mic,
  MicOff,
  Power,
  Send,
  SlidersHorizontal,
  Sparkles,
  Terminal,
} from 'lucide-react';
import BuggyEmblem from './BuggyEmblem';
import {
  AI_STATES,
  AI_STATUS_TEXT,
  CALM_SPEC_BARS,
  DEFAULT_ACTIVITY_TEXT,
  useAIState,
} from '../context/AIStateContext';

const WAVE_BINS = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 14, 8];
const IDLE_BAR_DURS = [2.1, 2.6, 1.9, 2.4, 2.8, 2.0, 2.5, 2.2, 2.7, 1.95, 2.35, 2.55];
const IDLE_BAR_DELAYS = [-0.2, -1.1, -0.5, -1.8, -0.7, -1.4, -0.3, -1.6, -0.9, -2.0, -0.6, -1.2];
const IDLE_BASE_SCALES = [0.28, 0.42, 0.62, 0.48, 0.78, 0.92, 0.74, 0.84, 0.56, 0.66, 0.44, 0.32];

const QUICK_CHIPS = [
  { label: 'Hey BUGGY', prompt: 'Hey BUGGY, how is the vibe today?', icon: Sparkles },
  { label: 'Workspace', prompt: 'BUGGY, inspect my project workspace', icon: FolderSearch },
  { label: 'Clean Temp', prompt: 'BUGGY, clean up my Downloads folder', icon: Terminal },
];

/**
 * Build a continuous 4-segment cubic Bezier capsule path (zero straight segments or corner joints).
 * Mirrors the native GDI+ GraphicsPath region in desktop_app.py 1:1.
 */
function buildOrganicCapsulePath(width, height, inset = 0, isCompact = true) {
  const w = width - inset * 2;
  const h = height - inset * 2;
  const cx1 = isCompact ? 0.445 : 0.482;
  const cy2 = isCompact ? 0.465 : 0.488;

  const left = inset;
  const top = inset;
  const right = inset + w;
  const bottom = inset + h;
  const midX = inset + 0.5 * w;
  const midY = inset + 0.5 * h;
  const rCtrlX = inset + (0.5 + cx1) * w;
  const lCtrlX = inset + (0.5 - cx1) * w;
  const tCtrlY = inset + (0.5 - cy2) * h;
  const bCtrlY = inset + (0.5 + cy2) * h;

  return [
    `M ${midX.toFixed(2)} ${top.toFixed(2)}`,
    `C ${rCtrlX.toFixed(2)} ${top.toFixed(2)}, ${right.toFixed(2)} ${tCtrlY.toFixed(2)}, ${right.toFixed(2)} ${midY.toFixed(2)}`,
    `C ${right.toFixed(2)} ${bCtrlY.toFixed(2)}, ${rCtrlX.toFixed(2)} ${bottom.toFixed(2)}, ${midX.toFixed(2)} ${bottom.toFixed(2)}`,
    `C ${lCtrlX.toFixed(2)} ${bottom.toFixed(2)}, ${left.toFixed(2)} ${bCtrlY.toFixed(2)}, ${left.toFixed(2)} ${midY.toFixed(2)}`,
    `C ${left.toFixed(2)} ${tCtrlY.toFixed(2)}, ${lCtrlX.toFixed(2)} ${top.toFixed(2)}, ${midX.toFixed(2)} ${top.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Smooth upper glass reflection arc hugging the organic top Bezier silhouette.
 */
function buildTopReflectionPath(width, height, isCompact = true) {
  const startX = width * (isCompact ? 0.17 : 0.23);
  const endX = width * (isCompact ? 0.83 : 0.77);
  const edgeY = isCompact ? 4.2 : 6.4;
  const crestY = isCompact ? 2.1 : 2.9;
  const c1x = width * 0.36;
  const c2x = width * 0.64;
  return `M ${startX.toFixed(1)} ${edgeY.toFixed(1)} C ${c1x.toFixed(1)} ${crestY.toFixed(1)}, ${c2x.toFixed(1)} ${crestY.toFixed(1)}, ${endX.toFixed(1)} ${edgeY.toFixed(1)}`;
}

/**
 * Generate a seamless periodic cubic-Bezier sine wave spanning [-wavelength, width + wavelength].
 */
function buildSineWavePath(baseY, amplitude, wavelength, totalWidth, phaseX = 0) {
  const half = wavelength / 2;
  const ctrlOffsetX = 0.4244 * half;
  const ctrlHeight = (4 / 3) * amplitude;
  const startX = -wavelength + phaseX;
  const segments = Math.ceil((totalWidth + wavelength * 2) / half) + 1;

  const parts = [`M ${startX.toFixed(1)} ${baseY.toFixed(1)}`];
  for (let i = 0; i < segments; i += 1) {
    const x0 = startX + i * half;
    const x1 = x0 + half;
    const dir = i % 2 === 0 ? -1 : 1;
    const cy = baseY + dir * ctrlHeight;
    parts.push(
      `C ${(x0 + ctrlOffsetX).toFixed(1)} ${cy.toFixed(1)}, ${(x1 - ctrlOffsetX).toFixed(1)} ${cy.toFixed(1)}, ${x1.toFixed(1)} ${baseY.toFixed(1)}`
    );
  }
  return parts.join(' ');
}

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
}) => {
  const aiCtx = useAIState();
  const rawUid = useId().replace(/:/g, '');
  const uid = `island-${rawUid}`;
  const [inputVal, setInputVal] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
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

  const displayStatus =
    isListening && transcript
      ? `"${transcript}"`
      : currentTask && !['COMPLETED', 'FAILED', 'CANCELLED'].includes(currentTask.state)
        ? currentTask.original_goal
        : aiCtx.activityDescription ||
          statusMessage ||
          DEFAULT_ACTIVITY_TEXT[AI_STATES.IDLE];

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

  const handleChipClick = (promptText) => {
    if (onSubmitCommand) onSubmitCommand(promptText);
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

  const svgW = isExpanded ? 508 : 488;
  const svgH = isExpanded ? 156 : 68;
  const isCompact = !isExpanded;

  const outerSurfacePath = buildOrganicCapsulePath(svgW, svgH, 0, isCompact);
  const rimCurvePath = buildOrganicCapsulePath(svgW, svgH, 0.9, isCompact);
  const innerSheenPath = buildTopReflectionPath(svgW, svgH, isCompact);
  const wavePathA = buildSineWavePath(svgH - 7.5, 2.6, 160, svgW, 0);
  const wavePathB = buildSineWavePath(svgH - 6.0, 3.1, 210, svgW, 24);
  const wavePathC = buildSineWavePath(svgH - 4.8, 1.8, 128, svgW, 12);

  return (
    <div
      className={`holo-island-shell ${isExpanded ? 'expanded' : 'compact'} ${
        isPywebviewDesktop ? 'desktop-native' : 'browser-preview'
      } ${stateModifier}`}
      onMouseDown={handleDragMouseDown}
    >
      {/* Continuous Organic Cubic-Bezier Glass Energy Field & Bottom Waves */}
      <svg
        className="holo-island-backdrop"
        viewBox={`0 0 ${svgW} ${svgH}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`${uid}-clip`}>
            <path d={outerSurfacePath} />
          </clipPath>

          <linearGradient id={`${uid}-glass`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#020B19" stopOpacity={isPywebviewDesktop ? '0.92' : '0.88'} />
            <stop offset="48%" stopColor="#04152E" stopOpacity={isPywebviewDesktop ? '0.90' : '0.84'} />
            <stop offset="100%" stopColor="#020B19" stopOpacity={isPywebviewDesktop ? '0.92' : '0.9'} />
          </linearGradient>

          <radialGradient id={`${uid}-core-bloom`} cx="11%" cy="50%" r="48%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.28" />
            <stop offset="38%" stopColor="#087CFF" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#020B19" stopOpacity="0" />
          </radialGradient>

          <radialGradient id={`${uid}-ambient-blue`} cx="55%" cy="100%" r="65%">
            <stop offset="0%" stopColor="#087CFF" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#020B19" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.34" />
            <stop offset="28%" stopColor="#A5F3FF" stopOpacity="0.52" />
            <stop offset="55%" stopColor="#087CFF" stopOpacity="0.38" />
            <stop offset="82%" stopColor="#00E5FF" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#087CFF" stopOpacity="0.3" />
          </linearGradient>

          <linearGradient id={`${uid}-energy-stream`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#087CFF" stopOpacity="0" />
            <stop offset="35%" stopColor="#00E5FF" stopOpacity="0.72" />
            <stop offset="65%" stopColor="#A5F3FF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#00E5FF" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`${uid}-specular`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A5F3FF" stopOpacity="0" />
            <stop offset="25%" stopColor="#A5F3FF" stopOpacity="0.26" />
            <stop offset="50%" stopColor="#A5F3FF" stopOpacity="0.42" />
            <stop offset="75%" stopColor="#A5F3FF" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#A5F3FF" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`${uid}-wave-mask`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0" />
            <stop offset="18%" stopColor="#00E5FF" stopOpacity="0.75" />
            <stop offset="50%" stopColor="#A5F3FF" stopOpacity="1" />
            <stop offset="82%" stopColor="#087CFF" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#087CFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#${uid}-clip)`}>
          {/* Deep Navy Frosted Glass Fill */}
          <path d={outerSurfacePath} fill={`url(#${uid}-glass)`} />

          {/* Breathing Inner Reactor & Blue Atmospheric Glow */}
          <path
            d={outerSurfacePath}
            fill={`url(#${uid}-core-bloom)`}
            className="holo-capsule-breathe"
          />
          <path d={outerSurfacePath} fill={`url(#${uid}-ambient-blue)`} />

          {/* Soft Curved Ice-Blue Glass Light Reflection */}
          <path
            d={innerSheenPath}
            fill="none"
            stroke={`url(#${uid}-specular)`}
            strokeWidth="1.4"
            strokeLinecap="round"
            className="holo-capsule-specular"
          />

          {/* Three Subtle Bottom Energy Sine Waves */}
          <g className="holo-bottom-waves">
            <g className="holo-bottom-wave wave-a">
              <path
                d={wavePathA}
                fill="none"
                stroke="#00E5FF"
                strokeWidth="1.05"
                strokeOpacity="0.4"
                strokeLinecap="round"
              />
            </g>
            <g className="holo-bottom-wave wave-b">
              <path
                d={wavePathB}
                fill="none"
                stroke="#087CFF"
                strokeWidth="0.9"
                strokeOpacity="0.34"
                strokeLinecap="round"
              />
            </g>
            <g className="holo-bottom-wave wave-c">
              <path
                d={wavePathC}
                fill="none"
                stroke={`url(#${uid}-wave-mask)`}
                strokeWidth="0.75"
                strokeOpacity="0.28"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>

        {/* Delicate Continuous Capsule Rim & Slowly Flowing Energy Filament */}
        <path
          d={rimCurvePath}
          fill="none"
          stroke={`url(#${uid}-rim)`}
          strokeWidth="1.05"
          className="holo-capsule-rim"
        />
        <path
          d={rimCurvePath}
          fill="none"
          stroke={`url(#${uid}-energy-stream)`}
          strokeWidth="1.45"
          strokeLinecap="round"
          pathLength="1000"
          strokeDasharray="135 865"
          className="holo-capsule-energy-flow"
        />
      </svg>

      {/* Main Dynamic Island Horizontal Row */}
      <div className="holo-island-pill-row">
        {/* LEFT: Living BUGGY Arc-Reactor Emblem */}
        <button
          type="button"
          className="holo-island-orb-btn holo-island-no-drag"
          onClick={onToggleMic}
          title={isListening ? 'Pause microphone' : 'Activate voice command'}
          aria-label="BUGGY reactor microphone trigger"
        >
          <span className="holo-reactor-atmo" aria-hidden="true" />
          <span className="holo-reactor-ripple" aria-hidden="true" />
          <svg
            className="holo-reactor-rings"
            viewBox="0 0 56 56"
            aria-hidden="true"
            style={
              audioLevel > 0.02
                ? { transform: `scale(${(1 + audioLevel * 0.14).toFixed(3)})` }
                : undefined
            }
          >
            {/* Outer subtle pulsing halo */}
            <circle
              cx="28"
              cy="28"
              r="25.5"
              fill="none"
              stroke="#00E5FF"
              strokeWidth="0.85"
              strokeOpacity="0.34"
              strokeDasharray="4 6"
              className="holo-reactor-ring-outer"
            />
            {/* Rotating arc-reactor segmented cyan/blue arcs */}
            <g className="holo-reactor-ring-rotator">
              <circle
                cx="28"
                cy="28"
                r="22.4"
                fill="none"
                stroke="#00E5FF"
                strokeWidth="1.35"
                strokeOpacity="0.72"
                strokeDasharray="28 18 12 22"
                strokeLinecap="round"
              />
              <circle
                cx="28"
                cy="28"
                r="22.4"
                fill="none"
                stroke="#A5F3FF"
                strokeWidth="1.15"
                strokeOpacity="0.65"
                strokeDasharray="8 44 6 82"
                strokeLinecap="round"
              />
            </g>
            {/* Inner counter-rotating blue light detail */}
            <g className="holo-reactor-ring-counter">
              <circle
                cx="28"
                cy="28"
                r="19.2"
                fill="none"
                stroke="#087CFF"
                strokeWidth="1.0"
                strokeOpacity="0.62"
                strokeDasharray="18 14 10 18"
                strokeLinecap="round"
              />
            </g>
          </svg>
          <BuggyEmblem
            size={32}
            aiState={canonicalState}
            audioLevel={audioLevel}
          />
        </button>

        {/* CENTER-LEFT: Status Indicator, Text, Subtitle & Living Voice Visualizer */}
        <div
          className="holo-island-center"
          onClick={toggleExpandTray}
          onDoubleClick={handleRecenter}
          title="Drag to move · Click for command tray · Double-click to snap under camera"
        >
          <div className="holo-island-top-line">
            <span className={`holo-island-dot ${stateModifier}`} />
            <span className="holo-island-label">{statusTitle}</span>
            <span
              className={`holo-island-wave ${
                isAudioDriven ? 'active' : isProcessing ? 'processing' : 'calm'
              }`}
              aria-hidden="true"
            >
              {WAVE_BINS.map((binIdx, i) => {
                const liveLevel = Math.max(
                  0.22,
                  Math.min(1, ((specBars[binIdx] || 5) + audioLevel * 14) / 22)
                );
                return (
                  <span
                    key={i}
                    className="holo-wave-bar"
                    style={{
                      '--bar-scale': isAudioDriven
                        ? liveLevel.toFixed(3)
                        : IDLE_BASE_SCALES[i],
                      '--bar-dur': `${IDLE_BAR_DURS[i]}s`,
                      '--bar-delay': `${IDLE_BAR_DELAYS[i]}s`,
                      '--proc-delay': `${(i * 0.08).toFixed(2)}s`,
                    }}
                  />
                );
              })}
            </span>
          </div>
          <div className="holo-island-subtitle">{displayStatus}</div>
        </div>

        {/* RIGHT: Evenly Spaced Vertical-Centered Controls */}
        <div
          className="holo-island-actions holo-island-no-drag"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className={`holo-island-btn ${isListening ? 'mic-active' : ''}`}
            onClick={onToggleMic}
            title={isListening ? 'Pause microphone' : 'Activate microphone'}
            aria-label={isListening ? 'Pause microphone' : 'Activate microphone'}
          >
            {isListening ? <Mic size={13} /> : <MicOff size={13} />}
          </button>

          <button
            type="button"
            className={`holo-island-btn ${isExpanded ? 'active' : ''}`}
            onClick={toggleExpandTray}
            title={isExpanded ? 'Collapse Dynamic Island' : 'Expand Quick Controls'}
            aria-label={isExpanded ? 'Collapse Dynamic Island' : 'Expand Quick Controls'}
          >
            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          <button
            type="button"
            className="holo-island-btn settings"
            onClick={handleOpenSettings}
            title="BUGGY Settings & HUD Controls"
            aria-label="Open settings and HUD controls"
          >
            <SlidersHorizontal size={13} />
          </button>

          <button
            type="button"
            className="holo-island-btn power"
            onClick={onEmergencyStop}
            title="Power / Emergency Stop"
            aria-label="Power and emergency stop"
          >
            <Power size={13} />
          </button>
        </div>
      </div>

      {/* Expanded Organic Command & Controls Tray */}
      {isExpanded && (
        <div
          className="holo-island-drawer holo-island-no-drag"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="holo-island-divider" aria-hidden="true" />
          <div className="holo-island-chips-row">
            {QUICK_CHIPS.map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.label}
                  type="button"
                  className="holo-island-chip"
                  onClick={() => handleChipClick(chip.prompt)}
                >
                  <Icon size={11} />
                  <span>{chip.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="holo-island-chip hud"
              onClick={handleFullscreen}
              title="Open Full-Screen Holographic HUD"
            >
              <Maximize2 size={11} />
              <span>HUD</span>
            </button>
            {isPywebviewDesktop && (
              <button
                type="button"
                className="holo-island-chip snap"
                onClick={handleRecenter}
                title="Re-center under webcam"
              >
                <Compass size={11} />
                <span>Snap</span>
              </button>
            )}
          </div>

          <form className="holo-floating-input-bar" onSubmit={handleSend}>
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask BUGGY or issue an order..."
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
