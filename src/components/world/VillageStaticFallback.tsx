export type WorldSceneMode = 'landing' | 'waiting';

export interface VillageStaticFallbackProps {
  mode: WorldSceneMode;
  className?: string;
  onSantaTap?: () => void;
}

export function VillageStaticFallback({ mode, className, onSantaTap }: VillageStaticFallbackProps) {
  const isWaiting = mode === 'waiting';

  return (
    <div className={['cc-world-static', className].filter(Boolean).join(' ')}>
      <svg
        aria-hidden="true"
        className="cc-world-static-svg"
        focusable="false"
        viewBox="0 0 420 260"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect fill="#09251d" height="260" rx="8" width="420" x="0" y="0" />
        <circle cx="346" cy="52" fill="#d6ad60" fillOpacity="0.18" r="28" />
        <circle cx="346" cy="52" fill="#f8f2e7" fillOpacity="0.92" r="14" />

        {/* Winter sky stars */}
        <circle cx="64" cy="40" fill="#f8f2e7" fillOpacity="0.7" r="1.5" />
        <circle cx="128" cy="28" fill="#d6ad60" fillOpacity="0.85" r="2" />
        <circle cx="192" cy="54" fill="#f8f2e7" fillOpacity="0.65" r="1.5" />
        <circle cx="264" cy="34" fill="#d6ad60" fillOpacity="0.7" r="1.5" />
        <circle cx="98" cy="86" fill="#f8f2e7" fillOpacity="0.5" r="1.2" />
        <circle cx="294" cy="72" fill="#f8f2e7" fillOpacity="0.55" r="1.2" />

        {/* Sleigh flight arc */}
        <path
          d={isWaiting ? 'M54 68 Q170 46 290 62' : 'M68 82 Q154 64 242 44'}
          fill="none"
          stroke="#d6ad60"
          strokeDasharray="4 6"
          strokeOpacity="0.5"
          strokeWidth="1.25"
        />

        {/* Santa sleigh & reindeer */}
        <g
          onClick={onSantaTap}
          style={onSantaTap ? { cursor: 'pointer', pointerEvents: 'auto' } : undefined}
          transform={isWaiting ? 'translate(226 42) scale(0.72)' : 'translate(216 32)'}
        >
          <path
            d="M4 20 C14 20 22 14 34 14 L46 14 L42 22 L12 22 Z"
            fill="#8d2638"
            stroke="#d6ad60"
            strokeWidth="1.2"
          />
          <path d="M2 25 L48 25" stroke="#d6ad60" strokeLinecap="round" strokeWidth="1.5" />
          <circle cx="26" cy="10" fill="#f8f2e7" r="4" />
          <path d="M46 18 L66 15" stroke="#d6ad60" strokeOpacity="0.7" strokeWidth="1" />
          <path d="M68 12 L78 14 L74 20 L66 18 Z" fill="#d6ad60" />
        </g>

        {/* Snowy hills */}
        <path
          d="M0 212 Q110 192 220 206 T420 200 L420 260 L0 260 Z"
          fill="#12372a"
          stroke="#d6ad60"
          strokeOpacity="0.24"
          strokeWidth="1"
        />

        {/* Pine trees */}
        <g fill="#0e2c22" stroke="#d6ad60" strokeOpacity="0.3" strokeWidth="1">
          <polygon points="48,198 70,136 92,198" />
          <polygon points="84,200 102,150 120,200" />
          <polygon points="312,198 334,140 356,198" />
          <polygon points="348,200 364,158 380,200" />
        </g>

        {/* Left cottage with warm windows */}
        <g transform="translate(128 142)">
          <rect
            fill="#12372a"
            height="60"
            stroke="#d6ad60"
            strokeOpacity="0.4"
            strokeWidth="1"
            width="64"
            x="0"
            y="18"
          />
          <polygon
            fill="#8d2638"
            points="-6,18 32,-6 70,18"
            stroke="#d6ad60"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <rect fill="#d6ad60" fillOpacity="0.88" height="16" rx="1" width="12" x="12" y="34" />
          <rect fill="#d6ad60" fillOpacity="0.88" height="16" rx="1" width="12" x="40" y="34" />
          <rect
            fill="#09251d"
            height="22"
            stroke="#d6ad60"
            strokeWidth="1"
            width="14"
            x="25"
            y="56"
          />
        </g>

        {/* Central village tree or clock spire in waiting mode */}
        {isWaiting ? (
          <g transform="translate(216 118)">
            <rect
              fill="#12372a"
              height="84"
              stroke="#d6ad60"
              strokeOpacity="0.45"
              strokeWidth="1"
              width="38"
              x="12"
              y="18"
            />
            <polygon
              fill="#8d2638"
              points="6,18 31,-6 56,18"
              stroke="#d6ad60"
              strokeOpacity="0.5"
              strokeWidth="1"
            />
            <circle
              cx="31"
              cy="44"
              fill="#f8f2e7"
              fillOpacity="0.92"
              r="11"
              stroke="#d6ad60"
              strokeWidth="1.5"
            />
            <path d="M31 38V44L35 46" stroke="#09251d" strokeLinecap="round" strokeWidth="1.5" />
          </g>
        ) : (
          <g transform="translate(216 154)">
            <rect
              fill="#12372a"
              height="48"
              stroke="#d6ad60"
              strokeOpacity="0.4"
              strokeWidth="1"
              width="72"
              x="0"
              y="16"
            />
            <polygon
              fill="#09251d"
              points="-5,16 36,-4 77,16"
              stroke="#d6ad60"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <rect fill="#d6ad60" fillOpacity="0.85" height="14" rx="1" width="14" x="14" y="30" />
            <rect fill="#d6ad60" fillOpacity="0.85" height="14" rx="1" width="14" x="44" y="30" />
          </g>
        )}

        {/* Lantern posts along snow path */}
        <g stroke="#d6ad60" strokeWidth="1.2">
          <line x1="112" x2="112" y1="204" y2="184" />
          <circle cx="112" cy="182" fill="#d6ad60" r="3" />
          <line x1="298" x2="298" y1="204" y2="184" />
          <circle cx="298" cy="182" fill="#d6ad60" r="3" />
        </g>

        {/* Central pine tree with star topper */}
        <g transform="translate(262 152)">
          <polygon fill="#184a39" points="16,0 0,48 32,48" stroke="#d6ad60" strokeOpacity="0.35" />
          <circle cx="16" cy="-2" fill="#d6ad60" r="3" />
        </g>
      </svg>
    </div>
  );
}
