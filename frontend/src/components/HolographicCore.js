import React, { useEffect, useRef, useState } from 'react';
import BuggyEmblem from './BuggyEmblem';
import { CALM_CORE_BARS, useAIState } from '../context/AIStateContext';

const PARTICLES = [
  { angle: 12, radius: 146, size: 4, delay: '0s' },
  { angle: 44, radius: 156, size: 3, delay: '0.4s' },
  { angle: 78, radius: 142, size: 5, delay: '0.8s' },
  { angle: 112, radius: 154, size: 3, delay: '1.2s' },
  { angle: 148, radius: 144, size: 4, delay: '1.6s' },
  { angle: 184, radius: 158, size: 3, delay: '0.3s' },
  { angle: 218, radius: 145, size: 5, delay: '0.9s' },
  { angle: 252, radius: 152, size: 3, delay: '1.5s' },
  { angle: 286, radius: 144, size: 4, delay: '0.6s' },
  { angle: 318, radius: 156, size: 3, delay: '1.1s' },
  { angle: 342, radius: 148, size: 4, delay: '1.8s' },
  { angle: 356, radius: 138, size: 3, delay: '0.2s' },
];

const HolographicCore = ({
  agentState: agentStateProp,
  isListening: isListeningProp,
  isSpeaking: isSpeakingProp,
  currentActionLabel: actionLabelProp,
  onCoreClick,
  audioAnalyser = null,
  audioLevel: audioLevelProp,
  compact = false,
}) => {
  const aiCtx = useAIState();
  const agentState = agentStateProp ?? aiCtx.aiState ?? 'IDLE';
  const isListening = isListeningProp ?? aiCtx.isListening ?? false;
  const isSpeaking = isSpeakingProp ?? aiCtx.isSpeaking ?? false;
  const currentActionLabel = actionLabelProp ?? aiCtx.activityDescription ?? '';

  const [waveHeights, setWaveHeights] = useState(CALM_CORE_BARS);
  const [localAudioLevel, setLocalAudioLevel] = useState(0);
  const animationFrameRef = useRef(null);

  let canonicalState = 'IDLE';
  let stateClass = 'state-idle';
  if (agentState === 'FAILED' || agentState === 'ERROR') {
    canonicalState = 'ERROR';
    stateClass = 'state-error';
  } else if (agentState === 'COMPLETED') {
    canonicalState = 'COMPLETED';
    stateClass = 'state-completed';
  } else if (isSpeaking || agentState === 'SPEAKING') {
    canonicalState = 'SPEAKING';
    stateClass = 'state-speaking';
  } else if (isListening || agentState === 'LISTENING') {
    canonicalState = 'LISTENING';
    stateClass = 'state-listening';
  } else if (agentState === 'EXECUTING' || agentState === 'VERIFYING') {
    canonicalState = 'EXECUTING';
    stateClass = 'state-executing';
  } else if (
    agentState === 'PLANNING' ||
    agentState === 'UNDERSTANDING' ||
    agentState === 'PROCESSING' ||
    agentState === 'THINKING'
  ) {
    canonicalState = 'THINKING';
    stateClass = 'state-thinking';
  }

  useEffect(() => {
    if (!audioAnalyser) {
      setWaveHeights(CALM_CORE_BARS);
      setLocalAudioLevel(0);
      return undefined;
    }

    const dataArray = new Uint8Array(audioAnalyser.frequencyBinCount);
    let lastSampleTime = 0;

    const updateSpectrum = (ts) => {
      if (ts - lastSampleTime >= 45) {
        lastSampleTime = ts;
        audioAnalyser.getByteFrequencyData(dataArray);
        const step = Math.max(1, Math.floor(dataArray.length / 40));
        const newHeights = [];
        let energySum = 0;
        for (let i = 0; i < 40; i++) {
          const val = dataArray[i * step] || 0;
          energySum += val;
          newHeights.push(Math.max(5, Math.min(34, (val / 255) * 32)));
        }
        const normalized = Math.min(1, energySum / (40 * 140));
        setWaveHeights(newHeights);
        setLocalAudioLevel(normalized);
      }
      animationFrameRef.current = requestAnimationFrame(updateSpectrum);
    };

    animationFrameRef.current = requestAnimationFrame(updateSpectrum);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [audioAnalyser, isSpeaking, isListening]);

  const effectiveAudioLevel =
    audioAnalyser != null
      ? localAudioLevel
      : typeof audioLevelProp === 'number'
        ? audioLevelProp
        : aiCtx.audioLevel || 0;

  const displayedWaveHeights =
    audioAnalyser != null
      ? waveHeights
      : (isSpeaking || isListening) && Array.isArray(aiCtx.coreBars)
        ? aiCtx.coreBars
        : CALM_CORE_BARS;

  const hasLiveAudio = Boolean(audioAnalyser) || ((isSpeaking || isListening) && effectiveAudioLevel > 0.01);

  return (
    <div className={`cyber-core-wrapper ${stateClass} ${compact ? 'compact' : ''}`}>
      {/* Cyan Energy Pulse Ring */}
      <div className="cyber-energy-pulse" aria-hidden="true" />

      {/* Layered Concentric Holographic Rings + Inner Scanning Segments */}
      <div className="cyber-ring cyber-ring-outer" />
      <div className="cyber-ring cyber-ring-arcs" />
      <div className="cyber-ring cyber-ring-mid-blue" />
      <div className="cyber-ring cyber-ring-inner-segmented" aria-hidden="true" />
      <div className="cyber-ring cyber-ring-inner-arc" />
      <div className="cyber-ring-inner-scanner" aria-hidden="true">
        <span className="scanner-pip scanner-pip-a" />
        <span className="scanner-pip scanner-pip-b" />
      </div>
      <div className="cyber-radar-sweep" />

      {/* Subtle Orbital Particles */}
      <div className="cyber-particles-orbit" aria-hidden="true">
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="cyber-particle"
            style={{
              width: `${p.size}px`,
              height: `${p.size}px`,
              transform: `rotate(${p.angle}deg) translateY(-${p.radius}px)`,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Circular Audio Waveform Spectrum (Real Audio Analyser or Calm Baseline) */}
      <div
        className={`cyber-radial-waves ${hasLiveAudio ? 'live-audio' : 'idle-baseline'}`}
        aria-hidden="true"
      >
        {displayedWaveHeights.map((h, i) => {
          const angle = (i / displayedWaveHeights.length) * 360;
          return (
            <div
              key={i}
              className="cyber-wave-tick"
              style={{
                height: `${h}px`,
                transform: `rotate(${angle}deg) translateY(-116px)`,
              }}
            />
          );
        })}
      </div>

      {/* Central Interactive Core with Living BUGGY Mascot */}
      <div
        className="cyber-core-center"
        onClick={onCoreClick}
        title={isSpeaking ? 'Click to pause speech' : isListening ? 'Click to pause mic' : 'Click to talk to BUGGY'}
      >
        <div
          className="cyber-core-aura"
          style={
            effectiveAudioLevel > 0.02
              ? {
                  transform: `scale(${(1 + effectiveAudioLevel * 0.14).toFixed(3)})`,
                  opacity: Math.min(1, 0.72 + effectiveAudioLevel * 0.28),
                }
              : undefined
          }
        />
        <BuggyEmblem
          size={compact ? 102 : 154}
          aiState={canonicalState}
          audioLevel={effectiveAudioLevel}
        />
      </div>

      {!compact && stateClass === 'state-executing' && currentActionLabel && (
        <div className="cyber-exec-badge">{currentActionLabel}</div>
      )}
    </div>
  );
};

export default HolographicCore;
