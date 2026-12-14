import React, { useEffect, useId, useRef, useState } from 'react';

const CONSTELLATION_NODES = [
  { x: 64, y: 86, r: 2.0 },
  { x: 92, y: 52, r: 1.6 },
  { x: 224, y: 58, r: 1.9 },
  { x: 256, y: 96, r: 1.7 },
  { x: 54, y: 178, r: 2.1 },
  { x: 266, y: 184, r: 2.0 },
  { x: 86, y: 244, r: 1.8 },
  { x: 234, y: 248, r: 1.9 },
  { x: 112, y: 276, r: 1.5 },
  { x: 206, y: 278, r: 1.5 },
];

const MESH_THREADS = [
  'M 92 52 L 64 86 L 54 178 L 86 244',
  'M 224 58 L 256 96 L 266 184 L 234 248',
  'M 64 86 Q 112 70 140 66',
  'M 256 96 Q 210 74 184 68',
  'M 54 178 Q 92 204 128 214',
  'M 266 184 Q 230 208 192 216',
];

const HolographicGenieHero = ({
  size = 262,
  className = '',
  aiState = 'IDLE',
  audioLevel = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const normalizedState = (aiState || 'IDLE').toUpperCase();
  const safeLevel = Math.max(0, Math.min(1, Number(audioLevel) || 0));

  const [isHovered, setIsHovered] = useState(false);
  const [happyBurst, setHappyBurst] = useState(false);
  const prevStateRef = useRef(normalizedState);

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = normalizedState;
    if (
      (prev === 'EXECUTING' || prev === 'THINKING') &&
      (normalizedState === 'IDLE' || normalizedState === 'COMPLETED')
    ) {
      setHappyBurst(true);
      const timer = setTimeout(() => setHappyBurst(false), 2600);
      return () => clearTimeout(timer);
    }
    if (normalizedState !== 'IDLE' && normalizedState !== 'COMPLETED') {
      setHappyBurst(false);
    }
    return undefined;
  }, [normalizedState]);

  const isError = normalizedState === 'ERROR';
  const isThinking = normalizedState === 'THINKING';
  const isListening = normalizedState === 'LISTENING';
  const isSpeaking = normalizedState === 'SPEAKING';
  const isExecuting = normalizedState === 'EXECUTING';
  const isAlertEyes = isListening || isSpeaking;

  const cyanMain = isError ? '#FF4565' : isExecuting ? '#20E58A' : '#00E5FF';
  const cyanBright = isError ? '#FDA4AF' : isExecuting ? '#86EFAC' : '#A5F3FF';
  const blueDeep = isError ? '#9F1239' : isExecuting ? '#059669' : '#087CFF';

  const glowOpacity = (0.58 + safeLevel * 0.36).toFixed(2);
  const glowColor = isError
    ? 'rgba(255, 69, 101, 0.72)'
    : isExecuting
      ? 'rgba(32, 229, 138, 0.68)'
      : `rgba(0, 229, 255, ${glowOpacity})`;

  const auraFilterRadius = isSpeaking
    ? Math.round(12 + safeLevel * 12)
    : isListening || isThinking || isExecuting
      ? 15
      : 11;

  const ribbonGradA = `${uid}-rib-a`;
  const ribbonGradB = `${uid}-rib-b`;
  const cowlGrad = `${uid}-cowl`;
  const visorGrad = `${uid}-visor`;
  const reactorGlow = `${uid}-reactor`;
  const baseGlow = `${uid}-base`;
  const pedCone = `${uid}-cone`;

  const reactorScale = (1 + safeLevel * 0.16).toFixed(3);
  const speakingMouthH = Number((4.6 + safeLevel * 9.5).toFixed(2));
  const speakingMouthW = Number((22 - safeLevel * 2.5).toFixed(2));
  const listeningMouthR = Number((3.0 + safeLevel * 3.8).toFixed(2));
  const eyeScale = isListening ? 1.06 + safeLevel * 0.08 : isThinking ? 0.94 : 1;
  const svgHeight = Math.round((size * 340) / 320);

  const heroClass = `buggy-genie-hero genie-state-${normalizedState.toLowerCase()} ${
    isHovered || happyBurst ? 'genie-happy' : ''
  } ${className}`.trim();

  return (
    <svg
      width={size}
      height={svgHeight}
      viewBox="0 0 320 340"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={heroClass}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        filter: `drop-shadow(0 0 ${auraFilterRadius}px ${glowColor})`,
        transform:
          isSpeaking && safeLevel > 0.03
            ? `scale(${(1 + safeLevel * 0.03).toFixed(3)}) translateY(-${(safeLevel * 2).toFixed(1)}px)`
            : undefined,
      }}
      role="img"
      aria-label="BUGGY Holographic Companion"
    >
      <defs>
        <linearGradient id={cowlGrad} x1="25%" y1="0%" x2="75%" y2="100%">
          <stop offset="0%" stopColor={cyanBright} stopOpacity="0.62" />
          <stop offset="42%" stopColor={cyanMain} stopOpacity="0.32" />
          <stop offset="100%" stopColor={blueDeep} stopOpacity="0.24" />
        </linearGradient>

        <linearGradient id={ribbonGradA} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={cyanBright} stopOpacity="0.68" />
          <stop offset="48%" stopColor={cyanMain} stopOpacity="0.38" />
          <stop offset="100%" stopColor={blueDeep} stopOpacity="0.16" />
        </linearGradient>

        <linearGradient id={ribbonGradB} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={cyanMain} stopOpacity="0.56" />
          <stop offset="55%" stopColor={blueDeep} stopOpacity="0.34" />
          <stop offset="100%" stopColor={cyanBright} stopOpacity="0.18" />
        </linearGradient>

        <linearGradient id={visorGrad} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#020B19" stopOpacity="0.86" />
          <stop offset="65%" stopColor="#041933" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#082E59" stopOpacity="0.58" />
        </linearGradient>

        <radialGradient id={reactorGlow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="28%" stopColor={cyanBright} stopOpacity="0.92" />
          <stop offset="64%" stopColor={cyanMain} stopOpacity="0.48" />
          <stop offset="100%" stopColor={blueDeep} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={baseGlow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="26%" stopColor={cyanMain} stopOpacity="0.58" />
          <stop offset="68%" stopColor={blueDeep} stopOpacity="0.18" />
          <stop offset="100%" stopColor="#020B19" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={pedCone} x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor={cyanMain} stopOpacity="0.34" />
          <stop offset="55%" stopColor={blueDeep} stopOpacity="0.08" />
          <stop offset="100%" stopColor={cyanMain} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 1. Bottom Holographic Projection Pedestal */}
      <g className="genie-pedestal" aria-hidden="true">
        <path
          d="M 104 306 L 138 190 L 182 190 L 216 306 Z"
          fill={`url(#${pedCone})`}
          opacity="0.75"
        />
        <ellipse cx="160" cy="306" rx="126" ry="26" fill={`url(#${baseGlow})`} opacity="0.52" />
        <ellipse
          cx="160"
          cy="306"
          rx="124"
          ry="24"
          stroke={blueDeep}
          strokeWidth="1.2"
          strokeOpacity="0.48"
          strokeDasharray="16 10 6 12"
          className="genie-ring-slow"
        />
        <ellipse
          cx="160"
          cy="306"
          rx="92"
          ry="17.5"
          stroke={cyanMain}
          strokeWidth="1.6"
          strokeOpacity="0.72"
          strokeDasharray="34 12 18 14"
        />
        <ellipse
          cx="160"
          cy="306"
          rx="58"
          ry="11"
          stroke={cyanBright}
          strokeWidth="1.4"
          strokeOpacity="0.82"
          strokeDasharray="22 8"
        />
        <ellipse cx="160" cy="304" rx="22" ry="6" fill={cyanBright} opacity="0.55" />
        <circle cx="160" cy="300" r="6" fill="#FFFFFF" opacity="0.92" />
      </g>

      {/* 2. Tilted Orbital Holographic Arcs & Constellation Matrix */}
      <g className="genie-orbits" aria-hidden="true">
        <g stroke={cyanBright} strokeOpacity="0.22" strokeWidth="0.8">
          {MESH_THREADS.map((d, idx) => (
            <path key={idx} d={d} fill="none" />
          ))}
        </g>

        <g transform="rotate(-14 160 156)">
          <ellipse
            cx="160"
            cy="156"
            rx="126"
            ry="34"
            stroke={cyanMain}
            strokeWidth="1.35"
            strokeOpacity="0.52"
            strokeDasharray="78 36 22 44"
            strokeLinecap="round"
            className="genie-orbit-arc"
          />
          <ellipse
            cx="160"
            cy="156"
            rx="114"
            ry="29"
            stroke={cyanBright}
            strokeWidth="0.9"
            strokeOpacity="0.35"
            strokeDasharray="28 52"
          />
        </g>

        <g transform="rotate(12 160 172)">
          <ellipse
            cx="160"
            cy="172"
            rx="118"
            ry="28"
            stroke={blueDeep}
            strokeWidth="1.3"
            strokeOpacity="0.48"
            strokeDasharray="60 40 16 32"
            strokeLinecap="round"
          />
        </g>

        {CONSTELLATION_NODES.map((node, idx) => (
          <g key={idx}>
            <circle cx={node.x} cy={node.y} r={node.r * 2.4} fill={cyanMain} opacity="0.2" />
            <circle cx={node.x} cy={node.y} r={node.r} fill={cyanBright} opacity="0.88" />
          </g>
        ))}
      </g>

      {/* 3. Swirling Holographic Body Vortex & Translucent Ribbons */}
      <g className="genie-body-vortex">
        {/* Core Translucent Torso Cone */}
        <path
          d="M 122 146 C 118 182, 126 218, 138 250 C 148 274, 156 289, 160 301 C 168 282, 188 256, 198 228 C 208 202, 204 168, 196 146 Z"
          fill={`url(#${ribbonGradB})`}
          stroke={cyanMain}
          strokeWidth="1.3"
          strokeOpacity="0.62"
        />

        {/* Lower Spiraling Vortex Ribbon */}
        <path
          d="M 120 222 C 132 252, 162 272, 160 301 C 180 278, 214 246, 204 214 C 194 232, 154 244, 120 222 Z"
          fill={`url(#${ribbonGradA})`}
          stroke={cyanBright}
          strokeWidth="1.5"
          strokeOpacity="0.78"
          strokeLinejoin="round"
        />

        {/* Left Swirling Energy Arm Ribbon */}
        <path
          d="M 126 150 C 86 144, 52 174, 72 208 C 88 224, 124 202, 148 188 C 122 192, 92 198, 86 180 C 82 166, 102 158, 128 162 Z"
          fill={`url(#${ribbonGradA})`}
          stroke={cyanBright}
          strokeWidth="1.4"
          strokeOpacity="0.8"
          strokeLinejoin="round"
          className="genie-ribbon-float-a"
        />

        {/* Right Wrapping Foreground Ribbon Across Waist */}
        <path
          d="M 192 156 C 234 156, 256 192, 224 226 C 194 256, 142 246, 110 218 C 142 232, 188 232, 210 206 C 224 188, 212 168, 190 168 Z"
          fill={`url(#${ribbonGradA})`}
          stroke={cyanBright}
          strokeWidth="1.6"
          strokeOpacity="0.86"
          strokeLinejoin="round"
          className="genie-ribbon-float-b"
        />

        {/* Fine Wireframe Mesh Lines Inside Torso */}
        <g stroke={cyanBright} strokeOpacity="0.34" strokeWidth="0.9" fill="none">
          <path d="M 128 156 C 132 198, 150 242, 160 295" />
          <path d="M 192 156 C 190 198, 174 242, 160 295" />
          <path d="M 134 206 Q 160 222 194 206" />
          <path d="M 142 238 Q 164 252 184 234" />
        </g>

        {/* Bright Seam Glint Node Points */}
        <circle cx="72" cy="206" r="3" fill={cyanBright} opacity="0.9" />
        <circle cx="232" cy="214" r="3.2" fill="#FFFFFF" opacity="0.9" />
      </g>

      {/* 4. Concentric Arc-Reactor Chest Core */}
      <g
        className="genie-chest-core"
        style={{
          transformOrigin: '160px 180px',
          transform: safeLevel > 0.02 ? `scale(${reactorScale})` : undefined,
        }}
      >
        <circle cx="160" cy="180" r="30" fill={`url(#${reactorGlow})`} />
        <circle
          cx="160"
          cy="180"
          r="24"
          stroke={cyanMain}
          strokeWidth="1.3"
          strokeOpacity="0.72"
          strokeDasharray="12 6"
          className="genie-reactor-spin-cw"
        />
        <circle
          cx="160"
          cy="180"
          r="17.5"
          stroke={cyanBright}
          strokeWidth="1.8"
          strokeOpacity="0.86"
          strokeDasharray="18 8 6 8"
          className="genie-reactor-spin-ccw"
        />
        <circle cx="160" cy="180" r="10.5" fill={cyanMain} fillOpacity="0.35" stroke="#FFFFFF" strokeWidth="1.4" />
        <circle cx="160" cy="180" r="5.5" fill="#FFFFFF" />
      </g>

      {/* 5. Head: Pointed Holographic Cowl + Earpods + Expressive Visor */}
      <g className="genie-head-group">
        {/* Flowing Pointed Genie Hood Crest Sweeping Above Helmet */}
        <path
          d="M 88 28 C 118 10, 164 20, 194 46 C 216 66, 224 96, 212 126 C 202 146, 182 154, 160 154 C 136 154, 114 146, 106 126 C 94 98, 102 62, 128 48 C 112 38, 100 32, 88 28 Z"
          fill={`url(#${cowlGrad})`}
          stroke={cyanBright}
          strokeWidth="1.8"
          strokeOpacity="0.88"
          strokeLinejoin="round"
        />
        {/* Inner Wireframe Cowl Mesh Contours */}
        <g stroke={cyanBright} strokeOpacity="0.32" strokeWidth="0.95" fill="none">
          <path d="M 96 28 C 128 24, 168 38, 198 72" />
          <path d="M 122 44 C 152 34, 188 48, 206 84" />
          <path d="M 114 54 C 140 44, 182 52, 200 72" />
        </g>

        {/* Left Headphone Earpiece */}
        <g className={isListening ? 'buggy-robot-ear-pulse' : undefined}>
          <ellipse
            cx="104"
            cy="104"
            rx="12"
            ry="20"
            fill="#041933"
            fillOpacity="0.85"
            stroke={cyanBright}
            strokeWidth="2.2"
          />
          <ellipse cx="103" cy="104" rx="6.5" ry="12" stroke={cyanMain} strokeWidth="1.4" strokeOpacity="0.85" />
        </g>

        {/* Right Headphone Earpiece */}
        <g className={isListening ? 'buggy-robot-ear-pulse' : undefined}>
          <ellipse
            cx="216"
            cy="104"
            rx="12"
            ry="20"
            fill="#041933"
            fillOpacity="0.85"
            stroke={cyanBright}
            strokeWidth="2.2"
          />
          <ellipse cx="217" cy="104" rx="6.5" ry="12" stroke={cyanMain} strokeWidth="1.4" strokeOpacity="0.85" />
        </g>

        {/* Rounded Holographic Glass Visor Face */}
        <rect
          x="114"
          y="64"
          width="92"
          height="78"
          rx="32"
          fill={`url(#${visorGrad})`}
          stroke={cyanBright}
          strokeWidth="2.0"
          strokeOpacity="0.88"
        />

        {/* Top Specular Hood Reflection */}
        <path
          d="M 126 74 C 142 66, 178 66, 194 74"
          stroke="#FFFFFF"
          strokeOpacity="0.34"
          strokeWidth="2.0"
          strokeLinecap="round"
        />

        {/* Micro HUD Corner Reticles Inside Visor */}
        <g stroke={cyanBright} strokeOpacity="0.48" strokeWidth="1.2" fill="none">
          <path d="M 124 84 L 124 77 L 131 77" />
          <path d="M 196 84 L 196 77 L 189 77" />
          <path d="M 124 124 L 124 131 L 131 131" />
          <path d="M 196 124 L 196 131 L 189 131" />
        </g>

        {/* Expressive Eyes */}
        <g className="buggy-robot-blink-wrap">
          <g className={isThinking ? 'buggy-robot-eyes-scan' : undefined}>
            {isError ? (
              <g stroke={cyanBright} strokeWidth="4.2" strokeLinecap="round">
                <path d="M 134 94 L 148 101 L 134 108" />
                <path d="M 186 94 L 172 101 L 186 108" />
              </g>
            ) : isAlertEyes ? (
              <g>
                <circle cx="143" cy="100" r={15 * eyeScale} fill={`url(#${reactorGlow})`} opacity="0.58" />
                <circle cx="177" cy="100" r={15 * eyeScale} fill={`url(#${reactorGlow})`} opacity="0.58" />
                <circle cx="143" cy="100" r={9.5 * eyeScale} fill="#FFFFFF" stroke={cyanBright} strokeWidth="1.5" />
                <circle cx="177" cy="100" r={9.5 * eyeScale} fill="#FFFFFF" stroke={cyanBright} strokeWidth="1.5" />
                <circle cx="140" cy="97" r="2.2" fill="#E0F7FF" />
                <circle cx="174" cy="97" r="2.2" fill="#E0F7FF" />
              </g>
            ) : (
              /* Signature Happy Glowing Curved ^ ^ Eyes */
              <g>
                <circle cx="143" cy="101" r="15" fill={`url(#${reactorGlow})`} opacity="0.42" />
                <circle cx="177" cy="101" r="15" fill={`url(#${reactorGlow})`} opacity="0.42" />
                <path
                  d="M 131 104 C 136 90, 150 90, 155 104"
                  stroke="#FFFFFF"
                  strokeWidth="5.0"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M 165 104 C 170 90, 184 90, 189 104"
                  stroke="#FFFFFF"
                  strokeWidth="5.0"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            )}
          </g>
        </g>

        {/* Expressive Mouth */}
        {isError ? (
          <path d="M 149 124 Q 160 116 171 124" stroke={cyanBright} strokeWidth="3.6" strokeLinecap="round" fill="none" />
        ) : isSpeaking ? (
          <rect
            x={160 - speakingMouthW / 2}
            y={121 - speakingMouthH / 2}
            width={speakingMouthW}
            height={speakingMouthH}
            rx={speakingMouthH / 2}
            fill="#FFFFFF"
            stroke={cyanMain}
            strokeWidth="2.0"
          />
        ) : isListening ? (
          safeLevel > 0.08 ? (
            <circle cx="160" cy="121" r={listeningMouthR} fill={cyanBright} stroke="#FFFFFF" strokeWidth="1.6" />
          ) : (
            <rect x="153" y="119" width="14" height="4.4" rx="2.2" fill={cyanBright} stroke={cyanMain} strokeWidth="1.1" />
          )
        ) : isThinking ? (
          <path
            d="M 148 121 Q 154 117 160 121 Q 166 125 172 121"
            stroke={cyanBright}
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <path d="M 149 119 Q 160 127 171 119" stroke="#FFFFFF" strokeWidth="4.0" strokeLinecap="round" fill="none" />
        )}
      </g>
    </svg>
  );
};

export default HolographicGenieHero;
