/** NoBars mark: the signal bars are gone, linked phones take their place. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="nb-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c1c1f" /><stop offset="1" stopColor="#0a0a0b" /></linearGradient>
        <linearGradient id="nb-line" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" /></linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="16" fill="url(#nb-bg)" stroke="rgba(255,255,255,.14)" />
      {/* ghost bars */}
      {[[14, 44], [25, 36], [36, 28], [47, 20]].map(([x, y]) => (
        <rect key={x} x={x - 3} y={y} width="6" height={50 - y} rx="3" fill="#fff" opacity=".07" />
      ))}
      <path d="M14 44 L25 36 L36 28 L47 20" fill="none" stroke="url(#nb-line)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="44" r="3.6" fill="#fff" opacity=".55" />
      <circle cx="25" cy="36" r="3.6" fill="#fff" opacity=".7" />
      <circle cx="36" cy="28" r="3.6" fill="#fff" opacity=".85" />
      <circle cx="47" cy="20" r="7.5" fill="#fff" opacity=".12" />
      <circle cx="47" cy="20" r="4.2" fill="#fff" />
    </svg>
  )
}
