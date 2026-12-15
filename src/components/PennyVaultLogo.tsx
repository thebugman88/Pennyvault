export function PennyVaultLogo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer Charcoal Vault Ring */}
        <rect
          x="2"
          y="2"
          width="32"
          height="32"
          rx="9"
          fill="#181B21"
          stroke="#C87A4B"
          strokeWidth="1.5"
        />
        {/* Vault Locking Spokes */}
        <path
          d="M18 5.5V8.5M18 27.5V30.5M5.5 18H8.5M27.5 18H30.5"
          stroke="#9C6B3B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Emerald Precision Inner Ring */}
        <circle
          cx="18"
          cy="18"
          r="9.25"
          stroke="#10B981"
          strokeOpacity="0.65"
          strokeWidth="1.25"
          strokeDasharray="3 2.5"
        />
        {/* Brushed Copper Penny Core */}
        <circle cx="18" cy="18" r="6.75" fill="url(#pennyCopperGrad)" />
        <circle
          cx="18"
          cy="18"
          r="5.2"
          stroke="#181B21"
          strokeOpacity="0.35"
          strokeWidth="0.75"
        />
        {/* Cent Mark (¢) */}
        <path
          d="M19.6 15.6C19.1 15.1 18.5 14.9 17.8 14.9C16.5 14.9 15.7 15.8 15.7 17.1V18.9C15.7 20.2 16.5 21.1 17.8 21.1C18.5 21.1 19.1 20.9 19.6 20.4M18 13.7V22.3"
          stroke="#111317"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient
            id="pennyCopperGrad"
            x1="12"
            y1="12"
            x2="24"
            y2="24"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#E3A579" />
            <stop offset="0.55" stopColor="#C87A4B" />
            <stop offset="1" stopColor="#9C6B3B" />
          </linearGradient>
        </defs>
      </svg>
      <span className="font-display text-lg font-bold tracking-tight text-[#F1F3F5]">
        PennyVault
      </span>
    </span>
  );
}
