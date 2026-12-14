export default function Brand() {
  return (
    <span className="soma-brand">
      <svg aria-hidden="true" viewBox="0 0 40 40" className="soma-mark">
        <defs>
          <linearGradient id="soma-tile" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b7c48" />
            <stop offset="1" stopColor="#004b29" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="10" fill="url(#soma-tile)" />
        <rect x="0.5" y="0.5" width="39" height="39" rx="9.5" fill="none" stroke="#ffffff" strokeOpacity="0.18" />
        <path d="M20 11v18M11 20h18" stroke="#f5f9f6" strokeWidth="3.2" strokeLinecap="square" />
      </svg>
      <span>
        <span className="soma-wordmark text-palmeiras-900">
          soma<span className="text-gold-500">.</span>
        </span>
        <span className="soma-tagline text-slate-500 font-medium hidden sm:block">Controle financeiro pessoal</span>
      </span>
    </span>
  );
}
