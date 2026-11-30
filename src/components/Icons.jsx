// Todos los íconos son SVG en línea (sin librerías externas), con
// stroke="currentColor" para heredar el color de texto/tema — igual que el original.

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

export function IcCar({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M3 13l1.5-5A2 2 0 0 1 6.4 6.5h11.2A2 2 0 0 1 19.5 8l1.5 5" />
      <rect x="2.5" y="13" width="19" height="5" rx="1.5" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </svg>
  )
}

export function IcGrid({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  )
}

export function IcScanner({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.4" />
    </svg>
  )
}

export function IcFace({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
    </svg>
  )
}

export function IcWrench({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.8 2.8-2-2 2.8-2.8z" />
    </svg>
  )
}

export function IcDoc({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M6 2.5h9l5 5v14H6z" />
      <path d="M14.5 2.5v5h5" />
      <path d="M9 13h6M9 17h6" />
    </svg>
  )
}

export function IcChecklist({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 3h6v3H9z" />
      <path d="M8.5 13l2 2 4.5-4.5" />
    </svg>
  )
}

export function IcTrophy({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <circle cx="12" cy="14.5" r="5.5" />
      <path d="M9 3.5l3 5.5 3-5.5" />
    </svg>
  )
}

export function IcWarning({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M12 3l9 16H3z" />
      <path d="M12 9v5" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function IcUser({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  )
}

export function IcReceipt({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M6 2h12v20l-2-1.3L14 22l-2-1.3L10 22l-2-1.3L6 22z" />
      <path d="M8.5 7h7M8.5 11h7M8.5 15h4" />
    </svg>
  )
}

export function IcBell({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 14 6 10z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </svg>
  )
}

export function IcLogout({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />
      <path d="M15 16l4-4-4-4" />
      <path d="M19 12H9" />
    </svg>
  )
}

export function IcMenu({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  )
}

export function IcMoon({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    </svg>
  )
}

export function IcExpand({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4" />
    </svg>
  )
}

export function IcImage({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.6" />
      <path d="M21 16l-5.5-5.5L7 19" />
    </svg>
  )
}

export function IcShield({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M12 3l7 3v6c0 5-3.5 7.5-7 9-3.5-1.5-7-4-7-9V6z" />
    </svg>
  )
}

export function IcShieldCheck({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M12 3l7 3v6c0 5-3.5 7.5-7 9-3.5-1.5-7-4-7-9V6z" />
      <path d="M9.5 12l1.8 1.8L15 10" />
    </svg>
  )
}

export function IcPlus({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function IcSun({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.6M12 18.9v2.6M4.5 12H2M22 12h-2.5M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M18.6 5.4l-1.8 1.8M7.2 16.8l-1.8 1.8" />
    </svg>
  )
}

export function IcMail({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <rect x="3" y="5" width="18" height="14" rx="2.4" />
      <path d="M3.5 6.5L12 13l8.5-6.5" />
    </svg>
  )
}

export function IcArrowRight({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M4 12h16M13 5l7 7-7 7" />
    </svg>
  )
}

export function IcTruck({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M3 16V7h9v9" />
      <path d="M12 10h4l3 3v3" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </svg>
  )
}

export function IcGlobe({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.6 2.4 4 5.3 4 8.5s-1.4 6.1-4 8.5c-2.6-2.4-4-5.3-4-8.5s1.4-6.1 4-8.5z" />
    </svg>
  )
}

export function IcMonitor({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <rect x="3" y="4.5" width="18" height="12" rx="1.6" />
      <path d="M8.5 20.5h7M12 16.5v4" />
    </svg>
  )
}

export function IcPhone({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.2" />
      <path d="M10.5 18.3h3" />
    </svg>
  )
}


export function IcLock({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

export function IcChart({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-8" /><path d="M22 20H2" />
    </svg>
  )
}

export function IcBrain({ className = 'ic-svg', ...rest }) {
  return (
    <svg className={className} {...base} {...rest}>
      <circle cx="6" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="12" r="2" />
      <path d="M8 6l8 6M8 18l8-6M6 8v8" />
    </svg>
  )
}
