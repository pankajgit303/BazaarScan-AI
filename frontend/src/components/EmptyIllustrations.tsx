/**
 * Clean, lightweight inline SVG empty-state illustrations in BazaarScan's emerald & saffron palette.
 */

export function EmptyDashboardIllustration({ className = 'h-36 w-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" fill="none" className={className} aria-hidden="true">
      <circle cx="100" cy="84" r="64" fill="#ecfdf5" />
      <rect x="44" y="42" width="112" height="82" rx="14" fill="#ffffff" stroke="#a7f3d0" strokeWidth="2.5" />
      <rect x="62" y="88" width="14" height="22" rx="4" fill="#d1fae5" />
      <rect x="84" y="74" width="14" height="36" rx="4" fill="#6ee7b7" />
      <rect x="106" y="60" width="14" height="50" rx="4" fill="#10b981" />
      <rect x="128" y="48" width="14" height="62" rx="4" fill="#059669" />
      <path d="M58 66L86 52L112 44L142 30" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="142" cy="30" r="6" fill="#f59e0b" />
      <circle cx="154" cy="116" r="16" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" />
      <text x="154" y="122" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="16" fontWeight="800" fill="#b45309">
        ₹
      </text>
    </svg>
  );
}

export function EmptySimulatorIllustration({ className = 'h-28 w-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 140" fill="none" className={className} aria-hidden="true">
      <circle cx="90" cy="72" r="56" fill="#ecfdf5" />
      <rect x="34" y="36" width="84" height="36" rx="12" fill="#ffffff" stroke="#a7f3d0" strokeWidth="2" />
      <rect x="46" y="48" width="44" height="6" rx="3" fill="#10b981" />
      <rect x="46" y="59" width="60" height="5" rx="2.5" fill="#cbd5e1" />
      <rect x="66" y="80" width="82" height="34" rx="12" fill="#dcf8c6" stroke="#86efac" strokeWidth="2" />
      <rect x="78" y="92" width="40" height="6" rx="3" fill="#047857" />
      <rect x="78" y="102" width="54" height="5" rx="2.5" fill="#6ee7b7" />
      <circle cx="136" cy="40" r="14" fill="#f59e0b" />
      <path d="M136 32L138.5 37.5L144 40L138.5 42.5L136 48L133.5 42.5L128 40L133.5 37.5L136 32Z" fill="#ffffff" />
    </svg>
  );
}

export function EmptyBuyersIllustration({ className = 'h-32 w-32' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 150" fill="none" className={className} aria-hidden="true">
      <circle cx="100" cy="76" r="58" fill="#ecfdf5" />
      <circle cx="68" cy="64" r="16" fill="#a7f3d0" />
      <path d="M44 106C44 92 54 84 68 84C82 84 92 92 92 106" fill="#6ee7b7" />
      <circle cx="104" cy="56" r="20" fill="#10b981" />
      <path d="M74 110C74 92 87 82 104 82C121 82 134 92 134 110" fill="#059669" />
      <circle cx="138" cy="68" r="14" fill="#fde68a" />
      <path d="M118 106C118 94 127 87 138 87C149 87 158 94 158 106" fill="#fbbf24" />
      <path d="M148 34C156 38 160 46 160 54" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
      <path d="M154 24C166 30 172 42 172 54" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
