import React, { useEffect, useRef } from 'react';

const STREAM_LANE_COUNT = 20;
const TOKENS_PER_LANE = 12;
const BOKEH_ORB_COUNT = 130;
export const TOTAL_PARTICLE_COUNT = STREAM_LANE_COUNT * TOKENS_PER_LANE + BOKEH_ORB_COUNT;

const BINARY_TOKENS = [
  '01',
  '0100000',
  '11 1 0',
  '1 0 0 11 0',
  '0 1 00 11 0',
  '1 0 0',
  '11 0',
  '0100000',
  '01',
  '11 1 0',
  '1',
  '0',
];

const STREAM_COLORS = ['#00E5FF', '#38BDF8', '#087CFF', '#72F4FF', '#A5F3FF'];

function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createBokehSprite(innerColor, midColor) {
  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  if (c) {
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.32, midColor);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
  }
  return off;
}

function createFlowFieldData() {
  const rand = createSeededRng(17970559);
  const lanes = [];
  const tokens = [];
  const bokehs = [];

  for (let l = 0; l < STREAM_LANE_COUNT; l++) {
    // Spread vertically around horizon [-1 .. +1], biasing depths across far/mid/near
    const norm = STREAM_LANE_COUNT > 1 ? (l / (STREAM_LANE_COUNT - 1)) * 2 - 1 : 0;
    const depth = l % 5 === 4 ? 0.82 + rand() * 0.18 : 0.24 + rand() * 0.56;
    const lane = {
      id: l,
      spread: norm + (rand() - 0.5) * 0.12,
      horizonBias: (rand() - 0.5) * 0.45,
      archLift: 0.05 + (1 - norm * 0.4) * 0.09 + rand() * 0.05,
      speed: (0.00042 + depth * 0.00088) * (0.85 + rand() * 0.35),
      depth,
      band: l % 3 === 0 ? 'low' : l % 3 === 1 ? 'mid' : 'high',
      phase: rand() * Math.PI * 2,
      waveAmp: 0.008 + rand() * 0.016,
      waveFreq: 1.6 + rand() * 1.4,
      color: STREAM_COLORS[l % STREAM_COLORS.length],
    };
    lanes.push(lane);

    for (let t = 0; t < TOKENS_PER_LANE; t++) {
      const slotSpacing = 1.34 / TOKENS_PER_LANE;
      const u = -0.18 + t * slotSpacing + rand() * slotSpacing * 0.55;
      const packetIdx = (l * 7 + t * 3) % BINARY_TOKENS.length;
      const isForeground = depth >= 0.8 && (l + t) % 2 === 0;

      tokens.push({
        laneIdx: l,
        u,
        text: BINARY_TOKENS[packetIdx],
        altText: BINARY_TOKENS[(packetIdx + 3) % BINARY_TOKENS.length],
        sizeMult: isForeground ? 1.32 + rand() * 0.42 : 0.78 + rand() * 0.38,
        alphaBase: isForeground
          ? 0.24 + rand() * 0.22
          : 0.18 + depth * 0.46 + rand() * 0.12,
        yJitter: (rand() - 0.5) * 14,
        binOffset: l * TOKENS_PER_LANE + t,
        energy: 0,
        phase: rand() * Math.PI * 2,
        color:
          depth > 0.72 && t % 3 === 0
            ? '#A5F3FF'
            : STREAM_COLORS[(l + t) % STREAM_COLORS.length],
      });
    }
  }

  for (let b = 0; b < BOKEH_ORB_COUNT; b++) {
    const depth = 0.2 + rand() * 0.8;
    const isLarge = b % 6 === 0;
    bokehs.push({
      u: -0.1 + rand() * 1.2,
      vBase: 0.05 + rand() * 0.9,
      radius: isLarge ? 10 + depth * 18 : 2.5 + depth * 7.5,
      speed: 0.00025 + depth * 0.00065,
      driftY: (rand() - 0.5) * 0.00018,
      phase: rand() * Math.PI * 2,
      alpha: isLarge ? 0.12 + rand() * 0.14 : 0.18 + depth * 0.35,
      isCyan: b % 3 !== 0,
      band: b % 3 === 0 ? 'low' : b % 3 === 1 ? 'mid' : 'high',
      binOffset: b,
      energy: 0,
      depth,
    });
  }

  return { lanes, tokens, bokehs };
}

/**
 * Evaluate curved 3D perspective stream Y position for normalized horizontal coordinate u.
 * Streams converge softly toward left-center horizon and fan outward toward right foreground.
 */
function evalStreamY(lane, u, width, height, ts, audioWaveBoost) {
  const clamped = Math.max(0, u + 0.18);
  const fan = 0.24 + 1.18 * Math.pow(clamped, 1.32);
  const arch = -Math.sin(Math.max(0, u) * Math.PI * 0.84) * lane.archLift * height;
  const ripple =
    Math.sin(u * Math.PI * lane.waveFreq - ts * 0.0014 + lane.phase) *
    (lane.waveAmp + audioWaveBoost * 0.022) *
    height;

  return (
    (0.51 + lane.horizonBias * 0.18 + lane.spread * 0.33 * fan) * height +
    arch +
    ripple
  );
}

const BinaryDustField = ({
  audioAnalyser = null,
  aiState = 'IDLE',
  isSpeaking = false,
  isListening = false,
  paused = false,
}) => {
  const canvasRef = useRef(null);
  const flowRef = useRef(null);
  const livePropsRef = useRef({
    audioAnalyser,
    aiState,
    isSpeaking,
    isListening,
    paused,
  });

  livePropsRef.current = {
    audioAnalyser,
    aiState,
    isSpeaking,
    isListening,
    paused,
  };

  useEffect(() => {
    if (paused) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (!flowRef.current) {
      flowRef.current = createFlowFieldData();
    }

    const cyanBokeh = createBokehSprite(
      'rgba(165, 243, 255, 0.95)',
      'rgba(0, 229, 255, 0.38)'
    );
    const blueBokeh = createBokehSprite(
      'rgba(114, 244, 255, 0.8)',
      'rgba(8, 124, 255, 0.34)'
    );

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 760;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const syncCanvasSize = () => {
      const parent = canvas.parentElement;
      width = (parent ? parent.clientWidth : window.innerWidth) || 1280;
      height = (parent ? parent.clientHeight : window.innerHeight) || 760;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    let freqData = null;
    let rafId = null;
    let lastDraw = 0;

    const renderFrame = (ts) => {
      const {
        audioAnalyser: analyser,
        aiState: state,
        isSpeaking: speaking,
        isListening: listening,
      } = livePropsRef.current;

      const audioActive = Boolean(analyser) && (speaking || listening);
      const minIntervalMs = audioActive ? 16 : 28;
      if (ts - lastDraw < minIntervalMs) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      const dt = Math.min(48, lastDraw ? ts - lastDraw : 16) / 16.67;
      lastDraw = ts;

      let lowAvg = 0;
      let midAvg = 0;
      let highAvg = 0;

      if (analyser && (speaking || listening)) {
        const binCount = analyser.frequencyBinCount || 32;
        if (!freqData || freqData.length !== binCount) {
          freqData = new Uint8Array(binCount);
        }
        analyser.getByteFrequencyData(freqData);

        const lowEnd = Math.max(1, Math.floor(binCount * 0.2));
        const midEnd = Math.max(lowEnd + 1, Math.floor(binCount * 0.6));

        for (let b = 0; b < lowEnd; b++) lowAvg += freqData[b] || 0;
        for (let b = lowEnd; b < midEnd; b++) midAvg += freqData[b] || 0;
        for (let b = midEnd; b < binCount; b++) highAvg += freqData[b] || 0;

        lowAvg /= lowEnd * 255;
        midAvg /= Math.max(1, midEnd - lowEnd) * 255;
        highAvg /= Math.max(1, binCount - midEnd) * 255;
      } else if (speaking) {
        lowAvg = 0.25;
        midAvg = 0.28;
        highAvg = 0.2;
      }

      const isThinking = state === 'THINKING' || state === 'EXECUTING';
      const stateSpeed = isThinking ? 1.55 : speaking ? 1.25 : 1.0;
      const audioWaveBoost = speaking ? lowAvg * 0.9 + midAvg * 0.5 : listening ? lowAvg * 0.45 : 0;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Left-origin volumetric cyan atmospheric beam + soft sweeping light mist (no hard lines)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sourceX = width * 0.12;
      const sourceY = height * 0.54;
      const sourceRadius = Math.max(width, height) * (0.48 + lowAvg * 0.14);
      const mistGrad = ctx.createRadialGradient(
        sourceX,
        sourceY,
        0,
        sourceX,
        sourceY,
        sourceRadius
      );
      mistGrad.addColorStop(0, `rgba(0, 229, 255, ${(0.28 + lowAvg * 0.24).toFixed(3)})`);
      mistGrad.addColorStop(0.28, `rgba(14, 165, 233, ${(0.18 + midAvg * 0.16).toFixed(3)})`);
      mistGrad.addColorStop(0.62, `rgba(8, 102, 224, ${(0.08 + midAvg * 0.08).toFixed(3)})`);
      mistGrad.addColorStop(1, 'rgba(2, 11, 24, 0)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, 0, width, height);

      // Secondary curved volumetric data-corridor mist bloom sweeping mid-left -> right
      const beamX = width * 0.36;
      const beamY = height * (0.48 + Math.sin(ts * 0.0008) * 0.02);
      const beamRadius = width * 0.42;
      const beamGrad = ctx.createRadialGradient(beamX, beamY, 0, beamX, beamY, beamRadius);
      beamGrad.addColorStop(0, `rgba(0, 195, 255, ${(0.11 + midAvg * 0.14).toFixed(3)})`);
      beamGrad.addColorStop(0.5, `rgba(8, 124, 255, ${(0.05 + lowAvg * 0.06).toFixed(3)})`);
      beamGrad.addColorStop(1, 'rgba(2, 11, 24, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, width, height);

      const { lanes, tokens, bokehs } = flowRef.current;
      ctx.restore();

      // 2. Floating soft bokeh dust orbs across depth layers
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < bokehs.length; i++) {
        const b = bokehs[i];
        let target = 0;
        if (freqData && (speaking || listening)) {
          const bin = (freqData[b.binOffset % freqData.length] || 0) / 255;
          const band = b.band === 'low' ? lowAvg : b.band === 'mid' ? midAvg : highAvg;
          target = Math.min(1, bin * 0.6 + band * 0.6);
        } else if (speaking) {
          target = 0.24;
        }
        b.energy += (target - b.energy) * (target > b.energy ? 0.28 : 0.08);

        b.u += b.speed * stateSpeed * (1 + b.energy * 1.8) * dt;
        b.vBase += (b.driftY + Math.sin(ts * 0.001 + b.phase) * 0.00018) * dt;
        if (b.u > 1.15) b.u = -0.15;
        if (b.vBase < -0.05) b.vBase = 1.04;
        else if (b.vBase > 1.05) b.vBase = -0.04;

        const bx = b.u * width;
        const by = b.vBase * height;
        const r = b.radius * (1 + b.energy * (speaking ? 0.65 : 0.35));
        const sprite = b.isCyan ? cyanBokeh : blueBokeh;

        ctx.globalAlpha = Math.min(0.85, b.alpha + b.energy * 0.42);
        ctx.drawImage(sprite, bx - r, by - r, r * 2, r * 2);
      }
      ctx.restore();

      // 3. Curved 3D perspective binary streams flowing left -> right
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let lastFontKey = '';

      const centerClearX = width * 0.5;
      const centerClearY = height * 0.45;

      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        const lane = lanes[tok.laneIdx];

        let targetEnergy = 0;
        if (freqData && (speaking || listening)) {
          const binVal = (freqData[tok.binOffset % freqData.length] || 0) / 255;
          const bandVal =
            lane.band === 'low' ? lowAvg : lane.band === 'mid' ? midAvg : highAvg;
          targetEnergy = Math.min(1, binVal * 0.65 + bandVal * 0.55);
        } else if (speaking) {
          targetEnergy = 0.22;
        }
        tok.energy += (targetEnergy - tok.energy) * (targetEnergy > tok.energy ? 0.3 : 0.08);

        const speedMult = 1 + tok.energy * (speaking ? 2.1 : 1.2) + midAvg * 0.9;
        tok.u += lane.speed * stateSpeed * speedMult * dt;
        if (tok.u > 1.18) {
          tok.u = -0.22;
        }

        const u = tok.u;
        const x = u * width;
        const y = evalStreamY(lane, u, width, height, ts, audioWaveBoost) + tok.yJitter;
        const yNext =
          evalStreamY(lane, u + 0.025, width, height, ts, audioWaveBoost) + tok.yJitter;

        // Tangent tilt aligned cleanly with curved flow path
        const dx = 0.025 * width;
        const dy = yNext - y;
        const angle = Math.max(-0.28, Math.min(0.28, Math.atan2(dy, dx)));

        // Perspective foreshortening: larger as streams sweep toward foreground right/bottom
        const perspFactor = 0.62 + lane.depth * 0.78 + Math.max(0, u) * 0.62 * lane.depth;
        const rawSize = (10.5 * tok.sizeMult * perspFactor) + tok.energy * (speaking ? 3.5 : 1.8);
        const fontSize = Math.max(8, Math.min(38, Math.round(rawSize)));

        const fontKey = `${fontSize}`;
        if (fontKey !== lastFontKey) {
          lastFontKey = fontKey;
          ctx.font = `600 ${fontSize}px "Fira Code", monospace`;
        }

        // Gently attenuate right over the BUGGY core emblem so avatar/orb stays razor-sharp
        const distFromCore = Math.hypot(x - centerClearX, y - centerClearY);
        const coreMask = Math.min(1, Math.max(0.24, (distFromCore - 65) / 165));

        // Edge horizontal fade near viewport boundaries
        const edgeFade = Math.min(
          1,
          Math.max(0, (u + 0.16) / 0.18),
          Math.max(0, (1.16 - u) / 0.18)
        );
        const alpha =
          Math.min(0.95, (tok.alphaBase + tok.energy * (speaking ? 0.45 : 0.25)) * coreMask * edgeFade);

        if (alpha <= 0.02) continue;

        const displayText =
          speaking && tok.energy > 0.58 && (Math.floor(ts * 0.014 + i) % 2 === 0)
            ? tok.altText
            : tok.text;

        ctx.save();
        ctx.translate(x, y);
        if (Math.abs(angle) > 0.008) ctx.rotate(angle);

        // Soft optical bokeh bloom for large foreground & highlighted midstream digits
        if (fontSize >= 20) {
          ctx.fillStyle = '#00E5FF';
          ctx.globalAlpha = alpha * 0.18;
          ctx.fillText(displayText, -1.2, 0.8);
          ctx.fillText(displayText, 1.2, -0.8);
          ctx.fillStyle = tok.color;
          ctx.globalAlpha = alpha * 0.68;
          ctx.fillText(displayText, 0, 0);
        } else {
          if (fontSize >= 13 || tok.energy > 0.4) {
            ctx.fillStyle = tok.energy > 0.45 ? '#A5F3FF' : '#00E5FF';
            ctx.globalAlpha = alpha * 0.28;
            ctx.fillText(displayText, 0, 0.8);
          }
          ctx.fillStyle = tok.energy > 0.48 && speaking ? '#FFFFFF' : tok.color;
          ctx.globalAlpha = alpha;
          ctx.fillText(displayText, 0, 0);
        }
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      className="cyber-binary-dust-canvas"
      aria-hidden="true"
    />
  );
};

export default BinaryDustField;
