import React, { useEffect, useRef, useState } from 'react';
import HolographicGenieHero from './HolographicGenieHero';
import VolumetricEnergySphere from './VolumetricEnergySphere';
import { CALM_CORE_BARS, useAIState } from '../context/AIStateContext';

const HolographicCore = ({
  agentState: agentStateProp,
  isListening: isListeningProp,
  isSpeaking: isSpeakingProp,
  currentActionLabel: actionLabelProp,
  onCoreClick,
  audioAnalyser = null,
  audioLevel: audioLevelProp,
  paused = false,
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
      {/* Volumetric 3D Asymmetric JARVIS Neural Energy Sphere */}
      <VolumetricEnergySphere
        audioAnalyser={audioAnalyser}
        aiState={canonicalState}
        isSpeaking={isSpeaking}
        isListening={isListening}
        paused={paused}
        compact={compact}
      />

      {/* Thinking Mode Subtle Plasma Sweep */}
      <div className="cyber-radar-sweep" aria-hidden="true" />

      {/* Live Audio Waveform Spectrum (prominent when speaking/listening) */}
      {hasLiveAudio && (
        <div className="cyber-radial-waves live-audio" aria-hidden="true">
          {displayedWaveHeights.map((h, i) => {
            const angle = (i / displayedWaveHeights.length) * 360;
            const radialOffset = 104 + ((i * 7) % 14);
            return (
              <div
                key={i}
                className="cyber-wave-tick"
                style={{
                  height: `${h}px`,
                  transform: `rotate(${angle}deg) translateY(-${radialOffset}px)`,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Central Interactive Core with Living Swirling Holographic Genie Mascot */}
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
        <HolographicGenieHero
          size={compact ? 182 : 262}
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
