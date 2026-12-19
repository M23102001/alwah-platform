export function AlwahLogo({ size = 40 }: { size?: number }) {
  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 rounded-2xl overflow-hidden shadow-md alwah-glow"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
        <defs>
          <linearGradient id="alwahBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#064E3B" />
          </linearGradient>
          <linearGradient id="alwahGold" x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#alwahBg)" />
        <rect
          x="14"
          y="14"
          width="36"
          height="36"
          rx="6"
          transform="rotate(45 32 32)"
          stroke="url(#alwahGold)"
          strokeWidth="2.4"
        />
        <rect
          x="14"
          y="14"
          width="36"
          height="36"
          rx="6"
          stroke="url(#alwahGold)"
          strokeWidth="2"
          opacity="0.65"
        />
        <path
          d="M22 25C25.5 23.5 29.5 24 32 26.5C34.5 24 38.5 23.5 42 25V40C38.5 38.5 34.5 39 32 41.5C29.5 39 25.5 38.5 22 40V25Z"
          fill="url(#alwahGold)"
        />
        <path d="M32 26.5V41.5" stroke="#064E3B" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="alwah-shimmer-overlay pointer-events-none" />
    </div>
  );
}
