import React, { useEffect, useId, useRef, useState } from 'react';

const BuggyEmblem = ({
  size = 136,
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

  // Brief celebratory happy-eyes reaction when finishing THINKING or EXECUTING cleanly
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
  const isHappyMode =
    !isError &&
    !isThinking &&
    !isListening &&
    !isSpeaking &&
    (isHovered || happyBurst || normalizedState === 'COMPLETED');

  const rimCyan = isError
    ? '#FF4565'
    : isExecuting
      ? '#20E58A'
      : '#00E5FF';

  const rimBright = isError
    ? '#FCA5A5'
    : isExecuting
      ? '#86EFAC'
      : '#72F4FF';

  const glowColor = isError
    ? 'rgba(255, 69, 101, 0.72)'
    : isExecuting
      ? 'rgba(32, 229, 138, 0.68)'
      : isThinking
        ? 'rgba(0, 229, 255, 0.78)'
        : isSpeaking
          ? `rgba(0, 229, 255, ${(0.58 + safeLevel * 0.36).toFixed(2)})`
          : isListening
            ? `rgba(0, 242, 254, ${(0.62 + safeLevel * 0.3).toFixed(2)})`
            : isHappyMode
              ? 'rgba(114, 244, 255, 0.76)'
              : 'rgba(0, 229, 255, 0.54)';

  const glowRadius = isSpeaking
    ? Math.round(12 + safeLevel * 12)
    : isThinking || isExecuting
      ? 16
      : isListening
        ? Math.round(14 + safeLevel * 8)
        : 12;

  const mascotStateClass = `buggy-mascot buggy-mascot-${normalizedState.toLowerCase()}`;

  const helmetGradId = `${uid}-helmet`;
  const helmetSheenId = `${uid}-sheen`;
  const earGradId = `${uid}-ear`;
  const visorGradId = `${uid}-visor`;
  const eyeGlowId = `${uid}-eyeglow`;

  const eyeScale = isListening ? 1.07 + safeLevel * 0.08 : isThinking ? 0.94 : 1;
  const speakingMouthH = Number((4.5 + safeLevel * 10.5).toFixed(2));
  const speakingMouthW = Number((26 - safeLevel * 3).toFixed(2));
  const listeningMouthR = Number((3.2 + safeLevel * 4.2).toFixed(2));

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${mascotStateClass} ${className}`.trim()}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        filter: `drop-shadow(0 0 ${glowRadius}px ${glowColor})`,
        transform:
          isSpeaking && safeLevel > 0.03
            ? `scale(${(1 + safeLevel * 0.04).toFixed(3)}) translateY(-${(safeLevel * 2).toFixed(1)}px)`
            : undefined,
      }}
      role="img"
      aria-label="BUGGY Robot Companion Emblem"
    >
      <defs>
        <radialGradient id={helmetGradId} cx="48%" cy="22%" r="76%">
          <stop offset="0%" stopColor={isError ? '#FDA4AF' : '#A5F9FF'} stopOpacity="0.46" />
          <stop offset="36%" stopColor={isError ? '#FB7185' : '#00A8FF'} stopOpacity="0.24" />
          <stop offset="76%" stopColor={isError ? '#7F1D1D' : '#05336B'} stopOpacity="0.34" />
          <stop offset="100%" stopColor={rimCyan} stopOpacity="0.62" />
        </radialGradient>

        <linearGradient id={helmetSheenId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#D8FAFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#72F4FF" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={earGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isError ? '#FECDD3' : '#99F6FF'} stopOpacity="0.48" />
          <stop offset="55%" stopColor={isError ? '#F43F5E' : '#008CFF'} stopOpacity="0.24" />
          <stop offset="100%" stopColor={rimCyan} stopOpacity="0.58" />
        </linearGradient>

        <linearGradient id={visorGradId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#020B17" stopOpacity="0.68" />
          <stop offset="58%" stopColor="#041830" stopOpacity="0.54" />
          <stop offset="100%" stopColor="#072547" stopOpacity="0.46" />
        </linearGradient>

        <radialGradient id={eyeGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="52%" stopColor={rimBright} stopOpacity="0.88" />
          <stop offset="100%" stopColor={rimCyan} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft Radial Feather Aura Integrating Mascot Into Energy Field */}
      <ellipse
        cx="100"
        cy="104"
        rx="82"
        ry="68"
        fill={rimCyan}
        opacity={isListening || isThinking ? 0.14 : 0.08}
      />

      {/* Left Side Holographic Earpiece Pod */}
      <path
        d="M 40 72 C 19 73, 14 89, 14 103 C 14 117, 19 133, 40 134 Z"
        fill={`url(#${earGradId})`}
        stroke={rimBright}
        strokeWidth="2.8"
        strokeOpacity="0.88"
        strokeLinejoin="round"
        className={isListening ? 'buggy-robot-ear-pulse' : undefined}
      />
      <path
        d="M 27 83 C 21 89, 20 96, 20 103 C 20 110, 21 117, 27 123"
        stroke={rimCyan}
        strokeWidth="2.0"
        strokeLinecap="round"
        opacity="0.78"
      />

      {/* Right Side Holographic Earpiece Pod */}
      <path
        d="M 160 72 C 181 73, 186 89, 186 103 C 186 117, 181 133, 160 134 Z"
        fill={`url(#${earGradId})`}
        stroke={rimBright}
        strokeWidth="2.8"
        strokeOpacity="0.88"
        strokeLinejoin="round"
        className={isListening ? 'buggy-robot-ear-pulse' : undefined}
      />
      <path
        d="M 173 83 C 179 89, 180 96, 180 103 C 180 110, 179 117, 173 123"
        stroke={rimCyan}
        strokeWidth="2.0"
        strokeLinecap="round"
        opacity="0.78"
      />

      {/* Translucent Holographic Cyan-Blue Robot Helmet Shell */}
      <rect
        x="34"
        y="40"
        width="132"
        height="122"
        rx="58"
        fill={`url(#${helmetGradId})`}
        stroke={rimBright}
        strokeWidth="2.8"
        strokeOpacity="0.9"
      />
      <rect
        x="38"
        y="44"
        width="124"
        height="114"
        rx="54"
        fill="none"
        stroke={rimCyan}
        strokeWidth="1"
        strokeOpacity="0.34"
      />

      {/* Top Crown Specular Sheen */}
      <path
        d="M 62 54 C 78 45, 122 45, 138 54"
        stroke={`url(#${helmetSheenId})`}
        strokeWidth="3.6"
        strokeLinecap="round"
      />

      {/* Semi-Transparent Deep Visor Glass */}
      <rect
        x="48"
        y="58"
        width="104"
        height="88"
        rx="32"
        fill={`url(#${visorGradId})`}
        stroke={rimCyan}
        strokeWidth="1.9"
        strokeOpacity="0.72"
      />

      {/* Subtle Holographic Visor Scanlines */}
      <g stroke={rimBright} strokeOpacity="0.09" strokeWidth="1">
        <line x1="56" y1="80" x2="144" y2="80" />
        <line x1="54" y1="101" x2="146" y2="101" />
        <line x1="58" y1="122" x2="142" y2="122" />
      </g>

      {/* Subtle Diagonal Glass Reflection Inside Visor */}
      <path
        d="M 60 71 C 74 63, 114 62, 134 68"
        stroke="#72F4FF"
        strokeOpacity="0.22"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Blinking & Reactive Eyes Group (nested so blink + glance transforms compose cleanly) */}
      <g className="buggy-robot-blink-wrap">
        <g className={isThinking ? 'buggy-robot-eyes-scan' : undefined}>
          {isError ? (
            <g stroke={rimBright} strokeWidth="4.5" strokeLinecap="round">
              {/* Worried / Alert > < Eyes */}
              <path d="M 69 89 L 85 97 L 69 105" />
              <path d="M 131 89 L 115 97 L 131 105" />
            </g>
          ) : isHappyMode || isExecuting ? (
            <g>
              {/* Happy Joyful ^ ^ Curved Glowing Eyes */}
              <circle cx="77" cy="98" r="17" fill={`url(#${eyeGlowId})`} opacity="0.34" />
              <circle cx="123" cy="98" r="17" fill={`url(#${eyeGlowId})`} opacity="0.34" />
              <path
                d="M 65 101 Q 77 82 89 101"
                stroke="#FFFFFF"
                strokeWidth="5.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 111 101 Q 123 82 135 101"
                stroke="#FFFFFF"
                strokeWidth="5.2"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          ) : (
            <g>
              {/* Soft Luminous Halos */}
              <circle cx="77" cy="97" r={18 * eyeScale} fill={`url(#${eyeGlowId})`} opacity="0.62" />
              <circle cx="123" cy="97" r={18 * eyeScale} fill={`url(#${eyeGlowId})`} opacity="0.62" />
              {/* Crisp Bright White-Cyan Robot Eyes */}
              <circle cx="77" cy="97" r={11 * eyeScale} fill="#FFFFFF" stroke={rimBright} strokeWidth="1.6" />
              <circle cx="123" cy="97" r={11 * eyeScale} fill="#FFFFFF" stroke={rimBright} strokeWidth="1.6" />
              {/* Thoughtful Glint Specular Dots */}
              <circle cx="73.5" cy="93.5" r="2.6" fill="#E0F7FF" opacity="0.9" />
              <circle cx="119.5" cy="93.5" r="2.6" fill="#E0F7FF" opacity="0.9" />
            </g>
          )}
        </g>
      </g>

      {/* Expressive Glowing Cyan Mouth Reactions */}
      {isError ? (
        <path
          d="M 86 129 Q 100 120 114 129"
          stroke={rimBright}
          strokeWidth="4.2"
          strokeLinecap="round"
          fill="none"
        />
      ) : isSpeaking ? (
        <rect
          x={100 - speakingMouthW / 2}
          y={125 - speakingMouthH / 2}
          width={speakingMouthW}
          height={speakingMouthH}
          rx={speakingMouthH / 2}
          fill="#FFFFFF"
          stroke={rimCyan}
          strokeWidth="2.4"
        />
      ) : isListening ? (
        safeLevel > 0.08 ? (
          <circle
            cx="100"
            cy="125"
            r={listeningMouthR}
            fill={rimBright}
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
        ) : (
          <rect
            x="92"
            y="122.5"
            width="16"
            height="5"
            rx="2.5"
            fill={rimBright}
            stroke={rimCyan}
            strokeWidth="1.2"
          />
        )
      ) : isThinking ? (
        <path
          d="M 86 125 Q 93 121 100 125 Q 107 129 114 125"
          stroke={rimBright}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      ) : isHappyMode || isExecuting ? (
        <path
          d="M 84 120 Q 100 133 116 120"
          stroke="#FFFFFF"
          strokeWidth="4.6"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        /* Gentle Friendly Smile (smooth blend between cute smile and glowing horizontal bar) */
        <path
          d="M 86 122 Q 100 128 114 122"
          stroke="#FFFFFF"
          strokeWidth="4.5"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
};

export default BuggyEmblem;
