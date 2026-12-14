const baseProps = (size = 18) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
  style: { display: 'block', flexShrink: 0 },
});

export const BellIcon = ({ size = 17 }) => (
  <svg {...baseProps(size)}>
    <path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9Z" />
    <path d="M10 20a2.2 2.2 0 0 0 4 0" />
  </svg>
);

export const SearchIcon = ({ size = 17 }) => (
  <svg {...baseProps(size)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const CartIcon = ({ size = 18 }) => (
  <svg {...baseProps(size)}>
    <circle cx="9" cy="20" r="1.5" />
    <circle cx="17" cy="20" r="1.5" />
    <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6" />
  </svg>
);

export const GlobeIcon = ({ size = 15 }) => (
  <svg {...baseProps(size)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" />
  </svg>
);

export const MoonIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
  </svg>
);

export const SunIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const ChevronDownIcon = ({ size = 14 }) => (
  <svg {...baseProps(size)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const ChevronLeftIcon = ({ size = 18 }) => (
  <svg {...baseProps(size)}>
    <path d="m15 18-6-6 6-6" />
  </svg>
);

export const ChevronRightIcon = ({ size = 18 }) => (
  <svg {...baseProps(size)}>
    <path d="m9 18 6-6-6-6" />
  </svg>
);

export const PlayIcon = ({ size = 14 }) => (
  <svg {...baseProps(size)}>
    <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
  </svg>
);

export const PauseIcon = ({ size = 14 }) => (
  <svg {...baseProps(size)}>
    <rect x="6" y="4" width="4" height="16" fill="currentColor" stroke="none" rx="1" />
    <rect x="14" y="4" width="4" height="16" fill="currentColor" stroke="none" rx="1" />
  </svg>
);

export const TruckIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="M3 7h11v9H3z" />
    <path d="M14 10h4l3 3v3h-7z" />
    <circle cx="7.5" cy="17.5" r="1.5" />
    <circle cx="17.5" cy="17.5" r="1.5" />
  </svg>
);

export const RotateCcwIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const ShieldCheckIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const MessageSquareIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
  </svg>
);

export const PrinterIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="M4 19h16" />
    <path d="M6 19V5h12v14" />
    <path d="M6 9h12" />
    <path d="M10 9v3l2 2 2-2V9" />
  </svg>
);

export const SpoolIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3" />
    <path d="M12 4v5M12 15v5" />
  </svg>
);

export const DropletIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="M12 3.5 6.5 12a6.5 6.5 0 1 0 11 0L12 3.5Z" />
  </svg>
);

export const WrenchIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-3-3 2.5-2.5Z" />
  </svg>
);

export const CogIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
  </svg>
);

export const CubeIcon = ({ size = 20 }) => (
  <svg {...baseProps(size)}>
    <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
    <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />
  </svg>
);

export const StarIcon = ({ size = 12 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    style={{ display: 'inline-block', verticalAlign: '-1px', flexShrink: 0 }}
  >
    <polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2" />
  </svg>
);

export const UserIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <circle cx="12" cy="8" r="4" />
    <path d="M5 20a7 7 0 0 1 14 0" />
  </svg>
);

export const ClockIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const LogOutIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

export const HeartIcon = ({ size = 16, filled = false }) => (
  <svg {...baseProps(size)} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20.5C7 16.5 3 13.3 3 9.3 3 6.4 5.2 4.5 7.7 4.5c1.7 0 3.4.9 4.3 2.4.9-1.5 2.6-2.4 4.3-2.4 2.5 0 4.7 1.9 4.7 4.8 0 4-4 7.2-9 11.2Z" />
  </svg>
);

export const GridIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <rect x="4" y="4" width="7" height="7" rx="1" />
    <rect x="13" y="4" width="7" height="7" rx="1" />
    <rect x="4" y="13" width="7" height="7" rx="1" />
    <rect x="13" y="13" width="7" height="7" rx="1" />
  </svg>
);

export const ListIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M4 6h.01M4 12h.01M4 18h.01" />
  </svg>
);

export const ActivityIcon = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M3 12h4l2.5-6 4 12L16 12h5" />
  </svg>
);
