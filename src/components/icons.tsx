type P = { size?: number; className?: string; color?: string };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const CheckIcon = ({ size = 16, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2.5} className={className}>
    <path d="M5 12l5 5 9-10" />
  </svg>
);
export const LockIcon = ({ size = 18, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
export const UploadIcon = ({ size = 40, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={1.8} className={className}>
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </svg>
);
export const CameraIcon = ({ size = 22, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);
export const ChartIcon = ({ size = 22, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M4 19V9M10 19V5M16 19v-7M22 19H2" />
  </svg>
);
export const TrophyIcon = ({ size = 22, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />
  </svg>
);
