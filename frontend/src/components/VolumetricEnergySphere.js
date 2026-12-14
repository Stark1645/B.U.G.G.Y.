import React, { useEffect, useRef } from 'react';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rotatePoint3D(x, y, z, rx, ry, rz) {
  // Rotate X
  const cy = Math.cos(rx);
  const sy = Math.sin(rx);
  const y1 = y * cy - z * sy;
  const z1 = y * sy + z * cy;
  // Rotate Y
  const cx = Math.cos(ry);
  const sx = Math.sin(ry);
  const x2 = x * cx + z1 * sx;
  const z2 = -x * sx + z1 * cx;
  // Rotate Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x3 = x2 * cz - y1 * sz;
  const y3 = x2 * sz + y1 * cz;
  return [x3, y3, z2];
}

export function generateSphereTopology() {
  const rand = createRng(84729103);

  // 1. Warped organic harmonic rings at asymmetric oblique 3D tilts
  const ringConfigs = [
    { baseR: 0.86, count: 92, rx: 0.42, ry: -0.36, rz: 0.12, vx: 0.08, vy: 0.16, vz: 0.22, ex: 1.07, ey: 0.93, h1: 5, h2: 11, a1: 0.055, a2: 0.032, tone: 'bright', width: 1.4 },
    { baseR: 0.82, count: 84, rx: -0.68, ry: 0.48, rz: -0.28, vx: -0.09, vy: 0.14, vz: -0.19, ex: 0.92, ey: 1.09, h1: 7, h2: 13, a1: 0.06, a2: 0.035, tone: 'mid', width: 1.3 },
    { baseR: 0.74, count: 78, rx: 0.26, ry: 0.92, rz: 0.44, vx: 0.11, vy: -0.15, vz: 0.24, ex: 1.12, ey: 0.88, h1: 6, h2: 9, a1: 0.048, a2: 0.028, tone: 'deep', width: 1.25 },
    { baseR: 0.66, count: 72, rx: -1.04, ry: -0.22, rz: 0.61, vx: -0.12, vy: -0.11, vz: 0.27, ex: 0.95, ey: 1.06, h1: 4, h2: 10, a1: 0.052, a2: 0.025, tone: 'bright', width: 1.35 },
    { baseR: 0.92, count: 96, rx: 0.16, ry: -0.18, rz: -0.22, vx: 0.04, vy: 0.09, vz: -0.15, ex: 1.04, ey: 0.96, h1: 8, h2: 15, a1: 0.068, a2: 0.038, tone: 'deep', width: 1.1 },
  ];

  const rings = ringConfigs.map((cfg, idx) => {
    const verts = [];
    for (let i = 0; i < cfg.count; i++) {
      const t = (i / cfg.count) * Math.PI * 2;
      const harmonic =
        1 +
        cfg.a1 * Math.sin(cfg.h1 * t + idx * 1.1) +
        cfg.a2 * Math.cos(cfg.h2 * t - idx * 0.7) +
        0.022 * Math.sin(17 * t + rand() * 0.4);
      const r = cfg.baseR * harmonic;
      verts.push({
        x: Math.cos(t) * r * cfg.ex,
        y: Math.sin(t) * r * cfg.ey,
        z: Math.sin(t * 3 + idx) * 0.045,
        bin: i % 32,
        spark: i % 3 === 0 || rand() > 0.72,
      });
    }
    return { ...cfg, verts };
  });

  // 2. Curved stepped telemetry ladder ribbons (parallel arcs joined by radial rungs)
  const ladderSpecs = [
    { start: -1.35, span: 1.85, steps: 22, rIn: 0.72, rOut: 0.91, rx: 0.48, ry: -0.34, rz: 0.18, vx: 0.06, vy: 0.12, vz: 0.16 },
    { start: 1.75, span: 2.15, steps: 26, rIn: 0.68, rOut: 0.87, rx: -0.58, ry: 0.42, rz: -0.35, vx: -0.05, vy: 0.1, vz: -0.14 },
    { start: 3.85, span: 1.55, steps: 18, rIn: 0.78, rOut: 0.95, rx: 0.22, ry: 0.64, rz: 0.52, vx: 0.07, vy: -0.09, vz: 0.19 },
  ];

  const ladders = ladderSpecs.map((spec, lIdx) => {
    const inner = [];
    const outer = [];
    for (let i = 0; i <= spec.steps; i++) {
      const t = spec.start + (i / spec.steps) * spec.span;
      const stepJitter = ((i % 4 === 0) ? 0.025 : 0) - ((i % 5 === 0) ? 0.018 : 0);
      const r1 = spec.rIn + stepJitter;
      const r2 = spec.rOut + stepJitter + Math.sin(t * 6 + lIdx) * 0.024;
      inner.push({ x: Math.cos(t) * r1, y: Math.sin(t) * r1, z: 0.02 * Math.sin(t * 2) });
      outer.push({ x: Math.cos(t) * r2, y: Math.sin(t) * r2, z: 0.02 * Math.cos(t * 2) });
    }
    return { ...spec, inner, outer };
  });

  // 3. Asymmetric radial spiky projections + orthogonal stepped circuit jogs
  const spikes = [];
  for (let i = 0; i < 118; i++) {
    // Cluster angles organically with subtle directional bias
    const baseTheta = (i / 118) * Math.PI * 2 + (rand() - 0.5) * 0.09;
    const clusterWeight =
      0.5 +
      0.5 * Math.sin(baseTheta * 2 + 0.9) * Math.cos(baseTheta * 3 - 0.5);
    const rStart = 0.54 + rand() * 0.26;
    const spikeLen = 0.08 + clusterWeight * 0.16 + rand() * 0.11;
    const rEnd = Math.min(1.03, rStart + spikeLen);
    const tiltX = (rand() - 0.5) * 1.15;
    const tiltY = (rand() - 0.5) * 1.15;
    const p1 = rotatePoint3D(Math.cos(baseTheta) * rStart, Math.sin(baseTheta) * rStart, 0, tiltX, tiltY, 0);
    const stepped = i % 4 === 0;
    const bendTheta = baseTheta + (stepped ? (i % 8 === 0 ? 0.08 : -0.08) : 0);
    const rMid = rStart + (rEnd - rStart) * 0.62;
    const pMid = rotatePoint3D(Math.cos(baseTheta) * rMid, Math.sin(baseTheta) * rMid, 0, tiltX, tiltY, 0);
    const p2 = rotatePoint3D(Math.cos(bendTheta) * rEnd, Math.sin(bendTheta) * rEnd, 0, tiltX, tiltY, 0);

    spikes.push({
      p1,
      pMid: stepped ? pMid : null,
      p2,
      bright: i % 3 === 0,
      bin: i % 32,
      tipSpark: i % 2 === 0,
    });
  }

  // 4. Inner swirling flux arcs framing the central core silhouette
  const innerArcSpecs = [
    { r: 0.54, start: 0.2, span: 2.8, rx: 0.78, ry: -0.45, rz: 0.35, speed: 0.38 },
    { r: 0.58, start: 2.1, span: 2.5, rx: -0.64, ry: 0.72, rz: -0.5, speed: -0.34 },
    { r: 0.51, start: 3.9, span: 3.1, rx: 0.35, ry: 0.88, rz: 0.9, speed: 0.44 },
    { r: 0.62, start: -0.8, span: 2.2, rx: -0.86, ry: -0.38, rz: -0.15, speed: -0.29 },
  ];
  const innerArcs = innerArcSpecs.map((spec) => {
    const pts = [];
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const a = spec.start + (i / segs) * spec.span;
      pts.push([Math.cos(a) * spec.r, Math.sin(a) * spec.r, 0]);
    }
    return { ...spec, pts };
  });

  // 5. Dense orbital volumetric light-dust sparks
  const sparks = [];
  for (let i = 0; i < 240; i++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    // Concentrate sparks heavily in the volumetric outer shell [0.62..0.98]
    const shellR = 0.58 + Math.pow(rand(), 0.72) * 0.42;
    const sinTheta = Math.sqrt(Math.max(0, 1 - u * u));
    sparks.push({
      x: sinTheta * Math.cos(phi) * shellR,
      y: sinTheta * Math.sin(phi) * shellR,
      z: u * shellR,
      size: 2.8 + rand() * 4.2,
      hot: i % 4 === 0,
      bin: i % 32,
      driftPhase: rand() * Math.PI * 2,
    });
  }

  return { rings, ladders, spikes, innerArcs, sparks };
}

function createGlowSprite(coreRgb, midRgb, outerRgb) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(16, 16, 0.5, 16, 16, 16);
  grad.addColorStop(0, `rgba(${coreRgb}, 1)`);
  grad.addColorStop(0.24, `rgba(${midRgb}, 0.82)`);
  grad.addColorStop(0.55, `rgba(${outerRgb}, 0.28)`);
  grad.addColorStop(1, `rgba(${outerRgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
}

const VolumetricEnergySphere = ({
  audioAnalyser = null,
  aiState = 'IDLE',
  isSpeaking = false,
  isListening = false,
  paused = false,
  compact = false,
}) => {
  const backCanvasRef = useRef(null);
  const frontCanvasRef = useRef(null);
  const topologyRef = useRef(null);
  const spritesRef = useRef(null);
  const livePropsRef = useRef({ audioAnalyser, aiState, isSpeaking, isListening });

  livePropsRef.current = { audioAnalyser, aiState, isSpeaking, isListening };

  if (!topologyRef.current) {
    topologyRef.current = generateSphereTopology();
  }

  useEffect(() => {
    if (paused) return undefined;

    const backCanvas = backCanvasRef.current;
    const frontCanvas = frontCanvasRef.current;
    if (!backCanvas) return undefined;
    const bCtx = backCanvas.getContext('2d');
    const fCtx = frontCanvas ? frontCanvas.getContext('2d') : null;
    if (!bCtx) return undefined;

    if (!spritesRef.current) {
      spritesRef.current = {
        blue: createGlowSprite('240, 253, 255', '64, 214, 255', '0, 110, 255'),
        exec: createGlowSprite('240, 255, 250', '52, 240, 172', '0, 168, 120'),
        err: createGlowSprite('255, 235, 238', '255, 92, 124', '220, 38, 38'),
      };
    }

    const size = compact ? 220 : 372;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const configureCanvas = (c) => {
      if (!c) return;
      c.width = Math.floor(size * dpr);
      c.height = Math.floor(size * dpr);
      c.style.width = `${size}px`;
      c.style.height = `${size}px`;
    };
    configureCanvas(backCanvas);
    configureCanvas(frontCanvas);

    const cx = size * 0.5;
    const cy = size * 0.5;
    const radiusScale = size * 0.455;
    const focal = size * 1.45;
    const topology = topologyRef.current;

    let freqData = null;
    let rafId = null;
    let lastDraw = 0;
    let timeSec = 0;
    let smoothLevel = 0;

    const project = (x, y, z) => {
      const zWorld = z * radiusScale;
      const pScale = focal / (focal + zWorld);
      return [cx + x * radiusScale * pScale, cy + y * radiusScale * pScale, z, pScale];
    };

    const stampSpark = (ctx, sprite, sx, sy, sRadius, alpha) => {
      if (alpha <= 0.02) return;
      ctx.globalAlpha = Math.min(1, alpha);
      if (sprite) {
        ctx.drawImage(sprite, sx - sRadius, sy - sRadius, sRadius * 2, sRadius * 2);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1, sRadius * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawFrame = (ts) => {
      const { audioAnalyser: analyser, aiState: state, isSpeaking: speaking, isListening: listening } =
        livePropsRef.current;

      const minInterval = speaking || listening || state === 'THINKING' || state === 'EXECUTING' ? 20 : 32;
      if (ts - lastDraw < minInterval) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const dt = Math.min(0.05, lastDraw ? (ts - lastDraw) / 1000 : 0.024);
      lastDraw = ts;

      let avgAudio = 0;
      if (analyser && (speaking || listening)) {
        const len = analyser.frequencyBinCount || 32;
        if (!freqData || freqData.length !== len) freqData = new Uint8Array(len);
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < len; i++) sum += freqData[i] || 0;
        avgAudio = sum / (len * 255);
      }
      smoothLevel += (avgAudio - smoothLevel) * 0.25;

      const isErr = state === 'ERROR';
      const isExec = state === 'EXECUTING';
      const isThink = state === 'THINKING';
      const speedMult = isThink ? 2.6 : isExec ? 2.2 : listening ? 1.7 : speaking ? 1.45 + smoothLevel * 1.3 : 1.0;
      timeSec += dt * speedMult;

      const palette = isErr
        ? {
            deep: 'rgba(220, 38, 38, ',
            mid: 'rgba(255, 75, 110, ',
            bright: 'rgba(255, 175, 190, ',
            sprite: spritesRef.current?.err,
          }
        : isExec
          ? {
              deep: 'rgba(0, 145, 165, ',
              mid: 'rgba(24, 224, 154, ',
              bright: 'rgba(165, 255, 226, ',
              sprite: spritesRef.current?.exec,
            }
          : {
              deep: 'rgba(0, 88, 255, ',
              mid: 'rgba(0, 185, 255, ',
              bright: 'rgba(155, 244, 255, ',
              sprite: spritesRef.current?.blue,
            };

      bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bCtx.clearRect(0, 0, size, size);
      bCtx.globalCompositeOperation = 'lighter';

      if (fCtx) {
        fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        fCtx.clearRect(0, 0, size, size);
        fCtx.globalCompositeOperation = 'lighter';
      }

      const globalSpinX = Math.sin(timeSec * 0.27) * 0.24;
      const globalSpinY = timeSec * 0.22;

      // Helper to determine subtle face clearance fade ONLY for front overlay
      const frontClearanceAlpha = (px, py) => {
        const distFromFace = Math.hypot(px - cx, py - cy);
        const holeInner = compact ? 36 : 58;
        const holeOuter = compact ? 54 : 88;
        if (distFromFace <= holeInner) return 0;
        if (distFromFace >= holeOuter) return 1;
        return (distFromFace - holeInner) / (holeOuter - holeInner);
      };

      // 1. Render Warped Organic Wave Rings
      for (let rIdx = 0; rIdx < topology.rings.length; rIdx++) {
        const ring = topology.rings[rIdx];
        const rx = ring.rx + timeSec * ring.vx + globalSpinX;
        const ry = ring.ry + timeSec * ring.vy + globalSpinY;
        const rz = ring.rz + timeSec * ring.vz;

        const projected = [];
        for (let i = 0; i < ring.verts.length; i++) {
          const v = ring.verts[i];
          const binVal = freqData ? (freqData[v.bin % freqData.length] || 0) / 255 : 0;
          const wavePulse = 1 + binVal * (speaking ? 0.14 : 0.08) + Math.sin(timeSec * 2.2 + i * 0.4) * 0.014;
          const [x3, y3, z3] = rotatePoint3D(v.x * wavePulse, v.y * wavePulse, v.z * wavePulse, rx, ry, rz);
          projected.push(project(x3, y3, z3));
        }

        const baseCol = ring.tone === 'bright' ? palette.bright : ring.tone === 'mid' ? palette.mid : palette.deep;
        bCtx.lineWidth = ring.width;

        for (let i = 0; i < projected.length; i++) {
          const a = projected[i];
          const b = projected[(i + 1) % projected.length];
          const zAvg = (a[2] + b[2]) * 0.5;
          const depthAlpha = Math.max(0.16, Math.min(0.88, 0.54 - zAvg * 0.42 + smoothLevel * 0.22));

          bCtx.strokeStyle = `${baseCol}${depthAlpha.toFixed(2)})`;
          bCtx.beginPath();
          bCtx.moveTo(a[0], a[1]);
          bCtx.lineTo(b[0], b[1]);
          bCtx.stroke();

          if (ring.verts[i].spark) {
            stampSpark(bCtx, palette.sprite, a[0], a[1], (3.4 + smoothLevel * 2.4) * a[3], depthAlpha * 0.95);
          }

          // Sparse high-depth arcs render softly in foreground perimeter outside face
          if (fCtx && zAvg < -0.45) {
            const fade = Math.min(frontClearanceAlpha(a[0], a[1]), frontClearanceAlpha(b[0], b[1]));
            if (fade > 0.05) {
              fCtx.strokeStyle = `${palette.bright}${(depthAlpha * fade * 0.72).toFixed(2)})`;
              fCtx.lineWidth = ring.width;
              fCtx.beginPath();
              fCtx.moveTo(a[0], a[1]);
              fCtx.lineTo(b[0], b[1]);
              fCtx.stroke();
            }
          }
        }
      }

      // 2. Render Stepped Telemetry Ladder Ribbons (|-----|-----|)
      for (let lIdx = 0; lIdx < topology.ladders.length; lIdx++) {
        const lad = topology.ladders[lIdx];
        const rx = lad.rx + timeSec * lad.vx + globalSpinX;
        const ry = lad.ry + timeSec * lad.vy + globalSpinY;
        const rz = lad.rz + timeSec * lad.vz;

        const projIn = lad.inner.map((v) => {
          const [x3, y3, z3] = rotatePoint3D(v.x, v.y, v.z, rx, ry, rz);
          return project(x3, y3, z3);
        });
        const projOut = lad.outer.map((v) => {
          const pulse = 1 + smoothLevel * 0.06;
          const [x3, y3, z3] = rotatePoint3D(v.x * pulse, v.y * pulse, v.z * pulse, rx, ry, rz);
          return project(x3, y3, z3);
        });

        bCtx.lineWidth = 1.05;
        for (let i = 0; i < projIn.length; i++) {
          const pi = projIn[i];
          const po = projOut[i];
          const zAlpha = Math.max(0.14, Math.min(0.75, 0.45 - pi[2] * 0.35 + smoothLevel * 0.18));

          // Radial rung connecting inner to outer rail
          bCtx.strokeStyle = `${palette.mid}${(zAlpha * 0.85).toFixed(2)})`;
          bCtx.beginPath();
          bCtx.moveTo(pi[0], pi[1]);
          bCtx.lineTo(po[0], po[1]);
          bCtx.stroke();

          if (i < projIn.length - 1) {
            const piNext = projIn[i + 1];
            const poNext = projOut[i + 1];
            bCtx.strokeStyle = `${palette.deep}${(zAlpha * 0.78).toFixed(2)})`;
            bCtx.beginPath();
            bCtx.moveTo(pi[0], pi[1]);
            bCtx.lineTo(piNext[0], piNext[1]);
            bCtx.moveTo(po[0], po[1]);
            bCtx.lineTo(poNext[0], poNext[1]);
            bCtx.stroke();
          }

          if (i % 2 === 0) {
            stampSpark(bCtx, palette.sprite, po[0], po[1], 3.2 * po[3], zAlpha * 0.9);
          }
        }
      }

      // 3. Render Asymmetric Spiky Radial Projections & Stepped Circuit Jogs
      bCtx.lineWidth = 1.0;
      for (let sIdx = 0; sIdx < topology.spikes.length; sIdx++) {
        const sp = topology.spikes[sIdx];
        const binVal = freqData ? (freqData[sp.bin % freqData.length] || 0) / 255 : 0;
        const boost = 1 + binVal * (speaking ? 0.18 : 0.08);
        const rx = globalSpinX * 1.1;
        const ry = globalSpinY * 1.05;
        const rz = timeSec * 0.14;

        const [x1, y1, z1] = rotatePoint3D(sp.p1[0], sp.p1[1], sp.p1[2], rx, ry, rz);
        const [x2, y2, z2] = rotatePoint3D(sp.p2[0] * boost, sp.p2[1] * boost, sp.p2[2] * boost, rx, ry, rz);
        const a1 = project(x1, y1, z1);
        const a2 = project(x2, y2, z2);
        const alpha = Math.max(0.14, Math.min(0.84, 0.42 - z2 * 0.34 + binVal * 0.35));

        bCtx.strokeStyle = `${sp.bright ? palette.bright : palette.mid}${alpha.toFixed(2)})`;
        bCtx.beginPath();
        bCtx.moveTo(a1[0], a1[1]);
        if (sp.pMid) {
          const [xm, ym, zm] = rotatePoint3D(sp.pMid[0] * boost, sp.pMid[1] * boost, sp.pMid[2], rx, ry, rz);
          const am = project(xm, ym, zm);
          bCtx.lineTo(am[0], am[1]);
        }
        bCtx.lineTo(a2[0], a2[1]);
        bCtx.stroke();

        if (sp.tipSpark) {
          stampSpark(bCtx, palette.sprite, a2[0], a2[1], (2.8 + binVal * 2.6) * a2[3], alpha);
        }
      }

      // 4. Inner Crossing Orbital Arcs framing BUGGY in 3D space
      for (let aIdx = 0; aIdx < topology.innerArcs.length; aIdx++) {
        const arc = topology.innerArcs[aIdx];
        const rx = arc.rx + globalSpinX;
        const ry = arc.ry + globalSpinY;
        const rz = arc.rz + timeSec * arc.speed;

        bCtx.lineWidth = 1.9;
        for (let i = 0; i < arc.pts.length - 1; i++) {
          const pA = arc.pts[i];
          const pB = arc.pts[i + 1];
          const [x1, y1, z1] = rotatePoint3D(pA[0], pA[1], pA[2], rx, ry, rz);
          const [x2, y2, z2] = rotatePoint3D(pB[0], pB[1], pB[2], rx, ry, rz);
          const pr1 = project(x1, y1, z1);
          const pr2 = project(x2, y2, z2);
          const taper = Math.sin((i / arc.pts.length) * Math.PI);
          const alpha = Math.max(0.12, taper * (0.65 - z1 * 0.3 + smoothLevel * 0.25));

          bCtx.strokeStyle = `${palette.bright}${alpha.toFixed(2)})`;
          bCtx.beginPath();
          bCtx.moveTo(pr1[0], pr1[1]);
          bCtx.lineTo(pr2[0], pr2[1]);
          bCtx.stroke();

          if (fCtx && z1 < -0.22) {
            const fade = Math.min(frontClearanceAlpha(pr1[0], pr1[1]), frontClearanceAlpha(pr2[0], pr2[1]));
            if (fade > 0.05) {
              fCtx.strokeStyle = `${palette.bright}${(alpha * fade * 0.85).toFixed(2)})`;
              fCtx.lineWidth = 2.0;
              fCtx.beginPath();
              fCtx.moveTo(pr1[0], pr1[1]);
              fCtx.lineTo(pr2[0], pr2[1]);
              fCtx.stroke();
            }
          }
        }
      }

      // 5. Render 240 Volumetric Light-Dust Sparks
      for (let i = 0; i < topology.sparks.length; i++) {
        const sp = topology.sparks[i];
        const binVal = freqData ? (freqData[sp.bin % freqData.length] || 0) / 255 : 0;
        const twinkle = 0.65 + 0.35 * Math.sin(timeSec * 3.1 + sp.driftPhase);
        const swell = 1 + binVal * (speaking ? 0.12 : 0.06);
        const [x3, y3, z3] = rotatePoint3D(
          sp.x * swell,
          sp.y * swell,
          sp.z * swell,
          globalSpinX,
          globalSpinY * 1.15,
          timeSec * 0.08
        );
        const pr = project(x3, y3, z3);
        const sAlpha = Math.max(0.15, Math.min(0.95, (0.52 - z3 * 0.38) * twinkle + binVal * 0.35));
        const sRad = (sp.size + binVal * 2.6) * pr[3];

        stampSpark(bCtx, palette.sprite, pr[0], pr[1], sRad, sAlpha);

        if (fCtx && z3 < -0.45 && sp.hot) {
          const fade = frontClearanceAlpha(pr[0], pr[1]);
          if (fade > 0.08) {
            stampSpark(fCtx, palette.sprite, pr[0], pr[1], sRad * 1.15, sAlpha * fade * 0.9);
          }
        }
      }

      bCtx.globalCompositeOperation = 'source-over';
      if (fCtx) fCtx.globalCompositeOperation = 'source-over';

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [paused, compact]);

  return (
    <div className="cyber-volumetric-sphere" aria-hidden="true">
      <canvas ref={backCanvasRef} className="cyber-volumetric-canvas-back" />
      <canvas ref={frontCanvasRef} className="cyber-volumetric-canvas-front" />
    </div>
  );
};

export default VolumetricEnergySphere;
