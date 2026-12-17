import React from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/**
 * Bespoke Pro-AV Engineering Brand Mark for "AV- Topology Builder".
 * Features a precision midnight chassis with a tri-color orthogonal signal routing matrix
 * (Cyan = Video/AVoIP, Magenta = HDMI/Control, Emerald = Audio/Dante) and glowing port nodes.
 * Uses explicit hex fills/strokes so it stays razor-sharp in both Dark Studio and Light Blueprint modes.
 */
export const AppLogo: React.FC<AppLogoProps> = ({
  size = 38,
  className = '',
  glow = false,
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="AV- Topology Builder Logo"
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#13203d" />
          <stop offset="50%" stopColor="#091022" />
          <stop offset="100%" stopColor="#050814" />
        </linearGradient>
        <linearGradient id={`rim-${uid}`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#818cf8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id={`cyan-${uid}`} x1="14" y1="14" x2="40" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
        <linearGradient id={`pink-${uid}`} x1="34" y1="14" x2="52" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f472b6" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
        <linearGradient id={`green-${uid}`} x1="14" y1="50" x2="52" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#2dd4bf" />
        </linearGradient>
        {glow && (
          <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      {/* Chassis squircle */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        fill={`url(#bg-${uid})`}
        stroke={`url(#rim-${uid})`}
        strokeWidth="2"
      />

      {/* Subtle CAD micro-grid inside chassis */}
      <path
        d="M16 8V56 M32 8V56 M48 8V56 M8 16H56 M8 32H56 M8 48H56"
        stroke="#38bdf8"
        strokeOpacity="0.08"
        strokeWidth="1"
      />

      {/* Inner beveled engineering frame */}
      <rect
        x="6.5"
        y="6.5"
        width="51"
        height="51"
        rx="11"
        stroke="#94a3b8"
        strokeOpacity="0.14"
        strokeWidth="1"
      />

      {/* Tri-color Orthogonal Signal Bus Routing */}
      <g filter={glow ? `url(#glow-${uid})` : undefined}>
        {/* Emerald Audio/Dante Bus: bottom-left -> top-right */}
        <path
          d="M 16 48 L 16 30 Q 16 25 21 25 L 43 25 Q 48 25 48 20 L 48 16"
          stroke={`url(#green-${uid})`}
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Magenta HDMI/Control Bus: top-center -> bottom-right */}
        <path
          d="M 34 16 L 34 30 Q 34 35 39 35 L 43 35 Q 48 35 48 40 L 48 48"
          stroke={`url(#pink-${uid})`}
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Cyan AVoIP/Video Bus: top-left -> bottom-center */}
        <path
          d="M 16 16 L 21 16 Q 26 16 26 21 L 26 38 Q 26 43 31 43 Q 34 43 34 46 L 34 48"
          stroke={`url(#cyan-${uid})`}
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Precision Port Terminal Nodes (Outer Ring + Bright Core) */}
      {/* Top Row */}
      <circle cx="16" cy="16" r="5.4" fill="#091022" stroke="#22d3ee" strokeWidth="2.4" />
      <circle cx="16" cy="16" r="2.2" fill="#e0f2fe" />

      <circle cx="34" cy="16" r="5.4" fill="#091022" stroke="#f472b6" strokeWidth="2.4" />
      <circle cx="34" cy="16" r="2.2" fill="#fce7f3" />

      <circle cx="48" cy="16" r="5.4" fill="#091022" stroke="#34d399" strokeWidth="2.4" />
      <circle cx="48" cy="16" r="2.2" fill="#d1fae5" />

      {/* Bottom Row */}
      <circle cx="16" cy="48" r="5.4" fill="#091022" stroke="#34d399" strokeWidth="2.4" />
      <circle cx="16" cy="48" r="2.2" fill="#d1fae5" />

      <circle cx="34" cy="48" r="5.4" fill="#091022" stroke="#22d3ee" strokeWidth="2.4" />
      <circle cx="34" cy="48" r="2.2" fill="#e0f2fe" />

      <circle cx="48" cy="48" r="5.4" fill="#091022" stroke="#f472b6" strokeWidth="2.4" />
      <circle cx="48" cy="48" r="2.2" fill="#fce7f3" />
    </svg>
  );
};
