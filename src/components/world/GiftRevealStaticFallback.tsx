export interface GiftRevealStaticFallbackProps {
  opened: boolean;
}

export function GiftRevealStaticFallback({ opened }: GiftRevealStaticFallbackProps) {
  return (
    <div className="cc-world-static">
      <svg
        aria-hidden="true"
        className="cc-world-static-svg"
        focusable="false"
        viewBox="0 0 420 260"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect fill="#09251d" height="260" rx="8" width="420" x="0" y="0" />
        {/* Warm glow halo when gift is open */}
        {opened ? (
          <>
            <circle cx="210" cy="116" fill="#d6ad60" fillOpacity="0.22" r="76" />
            <circle cx="210" cy="116" fill="#f8f2e7" fillOpacity="0.14" r="46" />
          </>
        ) : null}

        {/* Restrained golden sparkle points */}
        <circle cx="136" cy="74" fill="#d6ad60" fillOpacity="0.75" r="2" />
        <circle cx="288" cy="70" fill="#d6ad60" fillOpacity="0.75" r="2" />
        <circle cx="164" cy="52" fill="#f8f2e7" fillOpacity="0.65" r="1.5" />
        <circle cx="258" cy="48" fill="#f8f2e7" fillOpacity="0.65" r="1.5" />

        {/* Emerald gift box body */}
        <rect
          fill="#12372a"
          height="84"
          rx="6"
          stroke="#d6ad60"
          strokeWidth="1.75"
          width="116"
          x="152"
          y="124"
        />
        <rect fill="#d6ad60" height="84" width="14" x="203" y="124" />
        <rect fill="#d6ad60" fillOpacity="0.88" height="12" width="116" x="152" y="160" />

        {/* Lid & bow (lifted when opened) */}
        <g transform={opened ? 'translate(0 -28) rotate(-8 210 116)' : 'translate(0 0)'}>
          <rect
            fill="#164435"
            height="24"
            rx="4"
            stroke="#d6ad60"
            strokeWidth="1.75"
            width="128"
            x="146"
            y="102"
          />
          <rect fill="#d6ad60" height="24" width="14" x="203" y="102" />
          <path
            d="M210 102 C192 80 172 90 184 102 Z M210 102 C228 80 248 90 236 102 Z"
            fill="#8d2638"
            stroke="#d6ad60"
            strokeWidth="1.5"
          />
        </g>
      </svg>
    </div>
  );
}
