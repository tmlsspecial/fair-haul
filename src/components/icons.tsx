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
export const ArrowRightIcon = ({ size = 16, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const MenuIcon = ({ size = 18, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
export const ShieldCheckIcon = ({ size = 20, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </svg>
);
export const FileCheckIcon = ({ size = 20, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 14l2 2 4-4" />
  </svg>
);
export const ScaleIcon = ({ size = 20, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M12 3v18M7 21h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z" />
  </svg>
);
export const EyeOffIcon = ({ size = 20, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7a13 13 0 0 1-2.7 3.8M6.6 6.6C4.4 8 3 10.2 2.5 12c1 2.5 4.5 7 9.5 7 1.7 0 3.2-.5 4.5-1.3" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </svg>
);
export const SearchIcon = ({ size = 18, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);
export const TruckIcon = ({ size = 20, className, color = "currentColor" }: P) => (
  <svg {...base(size)} stroke={color} className={className}>
    <path d="M2 6h11v10H2zM13 9h4l4 4v3h-8" />
    <circle cx="6" cy="18" r="2" />
    <circle cx="17" cy="18" r="2" />
  </svg>
);
