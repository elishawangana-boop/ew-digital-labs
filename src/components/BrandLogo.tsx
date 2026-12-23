interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = '' }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill="#171A27" />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14.5"
          stroke="url(#ew-logo-border)"
          strokeWidth="2"
        />
        <defs>
          <linearGradient
            id="ew-logo-border"
            x1="0"
            y1="0"
            x2="64"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#9164FF" stopOpacity="0.8" />
            <stop offset="0.6" stopColor="#4B91FF" stopOpacity="0.5" />
            <stop offset="1" stopColor="#3CCDDC" stopOpacity="0.4" />
          </linearGradient>
          <linearGradient
            id="ew-logo-w"
            x1="33"
            y1="19"
            x2="50"
            y2="45"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#9164FF" />
            <stop offset="0.55" stopColor="#4B91FF" />
            <stop offset="1" stopColor="#3CCDDC" />
          </linearGradient>
        </defs>
        <path d="M16 19H31V24.5H21.5V29.5H29.5V35H21.5V39.5H31V45H16V19Z" fill="#FFFFFF" />
        <path d="M33.5 19H39L41.8 35.2L45 24H49.2L44 45H39.4L33.5 19Z" fill="url(#ew-logo-w)" />
      </svg>
      <span className="font-display text-[17px] font-semibold tracking-tight text-white">
        EW Digital Labs
      </span>
    </span>
  );
}
