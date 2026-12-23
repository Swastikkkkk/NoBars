import { useRef, useState } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { ScrollTrigger } from "gsap/ScrollTrigger"

const buddies = [
  { name: "Arjun", d: "120 m NE", x: 150, y: 58 },
  { name: "Riya", d: "340 m W", x: 52, y: 118 },
  { name: "Kabir", d: "80 m S", x: 128, y: 168 },
]

/** Live location, drawn the way the app shows it: you in the middle, buddies by bearing and distance. */
export function LocationRadar() {
  const root = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<string | null>(null)
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // Loops run only while the tile is on screen.
    const loop = gsap.timeline({ paused: true })
    loop.to(".lr-sweep", { rotation: 360, svgOrigin: "110 110", duration: 6, ease: "none", repeat: -1 }, 0)
      .to(".lr-ping", { attr: { r: 16 }, opacity: 0, duration: 2.4, ease: "power2.out", stagger: { each: 0.8, repeat: -1 } }, 0)
    ScrollTrigger.create({ trigger: root.current, start: "top bottom", end: "bottom top", onToggle: s => (s.isActive ? loop.play() : loop.pause()) })
    gsap.from(".lr-buddy", { scale: 0, transformOrigin: "50% 50%", opacity: 0, duration: 0.8, ease: "back.out(2)", stagger: 0.15,
      scrollTrigger: { trigger: root.current, start: "top 85%", once: true } })
  }, { scope: root })
  return (
    <svg ref={root} viewBox="0 0 220 220" className="h-full w-full" role="img" aria-label="Buddies around you with distance and direction">
      <defs>
        <radialGradient id="lr-fade" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lr-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <circle cx="110" cy="110" r="104" fill="url(#lr-fade)" />
      {[34, 64, 94].map(r => <circle key={r} cx="110" cy="110" r={r} fill="none" stroke="#fff" strokeOpacity={r === 64 ? 0.06 : 0.09} strokeDasharray={r === 64 ? "2 5" : undefined} />)}
      <path className="lr-sweep" d="M110 110 L204 110 A94 94 0 0 0 176.5 43.5 Z" fill="url(#lr-beam)" />
      <text x="110" y="12" textAnchor="middle" fontSize="8" fill="#fff" fillOpacity="0.35">N</text>
      {buddies.map(b => (
        <g key={b.name} className="lr-buddy cursor-pointer" onPointerEnter={() => setHover(b.name)} onPointerLeave={() => setHover(null)}>
          <line x1="110" y1="110" x2={b.x} y2={b.y} stroke="#fff" strokeOpacity={hover === b.name ? 0.5 : 0.14} strokeDasharray="3 4" />
          <circle className="lr-ping" cx={b.x} cy={b.y} r="7" fill="none" stroke="#40E09E" strokeOpacity="0.7" />
          <circle cx={b.x} cy={b.y} r={hover === b.name ? 8 : 6.5} fill="#0b0b0c" stroke="#40E09E" strokeWidth="1.5" />
          <text x={b.x} y={b.y + 2.6} textAnchor="middle" fontSize="7" fontWeight="600" fill="#fff">{b.name[0]}</text>
          <g opacity={hover && hover !== b.name ? 0.35 : 1}>
            <text x={b.x} y={b.y - 12} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#fff">{b.name}</text>
            <text x={b.x} y={b.y + 18} textAnchor="middle" fontSize="7.5" fill="#fff" fillOpacity="0.55">{b.d}</text>
          </g>
        </g>
      ))}
      <circle cx="110" cy="110" r="11" fill="#fff" />
      <text x="110" y="113" textAnchor="middle" fontSize="7" fontWeight="700" fill="#000">You</text>
    </svg>
  )
}
