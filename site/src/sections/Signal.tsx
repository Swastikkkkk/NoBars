import { useEffect, useMemo, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useGSAP } from "@gsap/react"

gsap.registerPlugin(ScrollTrigger)

/** Two stage shapes in viewBox units: landscape for desktop, portrait for phones. caption = top of the caption, in % of the stage. */
const WIDE = { w: 1600, h: 1000, cx: 800, cy: 410, rx: 640, ry: 320, iconY: 400, pw: 36, ph: 62, label: 17, line: 3, caption: 85 }
const TALL = { w: 1000, h: 1600, cx: 500, cy: 640, rx: 380, ry: 500, iconY: 620, pw: 52, ph: 90, label: 34, line: 5, caption: 83 }
const TALL_Q = "(max-aspect-ratio: 1/1)"

const BAR = 88, GAP = 44, HEIGHTS = [110, 190, 270, 350]
const PATH = [180, 140, 90, 40, 0] // You, three strangers, Riya (degrees on the ring)
const OTHERS = [25, 64, 116, 162, 206, 236, 264, 294, 318, 340] // 10 more: 14 phones nearby in all
const NIGHT = ["4 bars.", "2 bars.", "No service.", "No service. 14 phones nearby.", "Sent. 3 hops, no internet."]
const CAP = "pointer-events-none absolute inset-x-0 px-6 text-center text-[clamp(1.25rem,2.6vw,2.25rem)] font-medium tracking-tight"

const INK = "#1d1d1f", MINT = "#3ee09e", DAY_MINT = "#2fd48b"

/** Small seeded PRNG so the scatter is the same on every load. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function build(tall: boolean) {
  const L = tall ? TALL : WIDE
  const r = rng(11)
  const at = (deg: number, k = 1) => {
    const a = (deg * Math.PI) / 180
    return { x: L.cx + Math.cos(a) * L.rx * k, y: L.cy - Math.sin(a) * L.ry * k }
  }
  const path = PATH.map(deg => ({ ...at(deg), rot: 0, deg }))
  const others = OTHERS.map(d => {
    const deg = d + (r() - 0.5) * 10
    return { ...at(deg, 0.9 + r() * 0.16), rot: (r() - 0.5) * 18, deg }
  })
  const ring = [...path, ...others].sort((a, b) => a.deg - b.deg)
  const links = path.slice(1).map((b, i) => { const a = path[i]; return { a, b, len: Math.hypot(b.x - a.x, b.y - a.y) } })
  const bars = HEIGHTS.map((h, i) => ({ x: L.cx - (BAR * 4 + GAP * 3) / 2 + i * (BAR + GAP), y: L.iconY + HEIGHTS[3] / 2 - h, h }))
  return { L, path, others, ring, links, bars }
}

/**
 * The signature scroll scene: your bars drop to nothing, the phones around you light a path to Riya,
 * and the night turns into the white page below.
 */
export function Signal() {
  const root = useRef<HTMLDivElement>(null)
  const [tall, setTall] = useState(() => typeof window !== "undefined" && window.matchMedia(TALL_Q).matches)
  useEffect(() => {
    const m = window.matchMedia(TALL_Q)
    const on = () => setTall(m.matches)
    m.addEventListener("change", on)
    return () => m.removeEventListener("change", on)
  }, [])
  const S = useMemo(() => build(tall), [tall])
  const { L } = S

  useGSAP(() => {
    const mm = gsap.matchMedia()
    gsap.set(".sg-phone", { scale: 0.6, transformOrigin: "50% 50%" })

    // Reduced motion: no scrub, just the readable end of the story on black.
    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(".sg-bar, .sg-cap", { opacity: 0 })
      gsap.set(".sg-phone", { opacity: 1, scale: 1 })
      gsap.set(".sg-ring, .sg-label, .sg-still", { opacity: 1 })
      gsap.set(".sg-link", { attr: { "stroke-dashoffset": 0 } })
      gsap.set(".sg-lit", { fill: MINT, stroke: MINT })
    })

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const html = document.documentElement
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 0.4, onToggle: s => html.toggleAttribute("data-quiet-nav", s.isActive), onUpdate: s => root.current?.toggleAttribute("data-day", s.progress > 0.86) },
      })
      const swap = (from: string, to: string, t: number) =>
        tl.to(from, { opacity: 0, duration: 0.03 }, t).to(to, { opacity: 1, duration: 0.03 }, t + 0.02)

      // 0 to 0.35: the bars drop out, tallest first.
      ;[3, 2, 1, 0].forEach((b, i) => tl.to(`.sg-bar-${b}`, { opacity: 0, duration: 0.025 }, 0.07 + i * 0.065))
      swap(".sg-cap-0", ".sg-cap-1", 0.135)
      swap(".sg-cap-1", ".sg-cap-2", 0.265)

      // 0.35 to 0.75: phones appear, then the message hops from You to Riya.
      tl.to(".sg-phone", { opacity: 1, scale: 1, duration: 0.06, ease: "power2.out", stagger: 0.003 }, 0.36)
        .to(".sg-ring, .sg-label", { opacity: 1, duration: 0.05 }, 0.4)
      swap(".sg-cap-2", ".sg-cap-3", 0.4)
      tl.to(".sg-lit-0", { fill: MINT, stroke: MINT, duration: 0.02 }, 0.48)
      S.links.forEach((_, i) => {
        tl.to(`.sg-link-${i}`, { attr: { "stroke-dashoffset": 0 }, duration: 0.04 }, 0.5 + i * 0.055)
          .to(`.sg-lit-${i + 1}`, { fill: MINT, stroke: MINT, duration: 0.02 }, 0.54 + i * 0.055)
      })
      swap(".sg-cap-3", ".sg-cap-4", 0.71)

      // 0.8 to 1: morning. Everything but the path fades, the page turns white.
      tl.to(".sg-stage", { backgroundColor: "#ffffff", duration: 0.14 }, 0.8)
        .to(".sg-other, .sg-ring, .sg-slot, .sg-cap-4", { opacity: 0, duration: 0.06 }, 0.8)
        .to(".sg-link", { stroke: INK, duration: 0.1 }, 0.82)
        .to(".sg-lit", { fill: DAY_MINT, stroke: DAY_MINT, duration: 0.1 }, 0.82)
        .to(".sg-label", { fill: INK, duration: 0.1 }, 0.82)
        .to(".sg-end", { opacity: 1, duration: 0.05 }, 0.88)
        .set({}, {}, 1) // keep the timeline exactly 1 long so positions read as scroll progress

      return () => html.removeAttribute("data-quiet-nav")
    })
  }, { scope: root, dependencies: [tall], revertOnUpdate: true })

  return (
    <div ref={root} className="relative motion-safe:h-[300vh]">
      <div className="sg-stage relative flex h-[80svh] items-center justify-center overflow-hidden bg-black motion-safe:sticky motion-safe:top-0 motion-safe:h-svh" style={{ containerType: "size" }}>
        <p className="sr-only">Your phone loses signal. 14 NoBars phones nearby carry your message to Riya in 3 hops, with no internet. Still connected.</p>
        {/* Keyed by layout so a resize across portrait/landscape mounts fresh elements for GSAP. */}
        <div key={tall ? "tall" : "wide"} aria-hidden className="relative" style={{ aspectRatio: `${L.w} / ${L.h}`, width: `min(100cqw, ${(L.w / L.h) * 100}cqh)` }}>
          <svg viewBox={`0 0 ${L.w} ${L.h}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full">
            {/* Faint mesh between neighbours. */}
            <g className="sg-ring" opacity={0} stroke="#333336" strokeWidth={L.line * 0.6} strokeDasharray={`${L.line} ${L.line * 3}`}>
              {S.ring.map((a, i) => { const b = S.ring[(i + 1) % S.ring.length]; return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} /> })}
            </g>
            {/* The message path, drawn with stroke-dashoffset. */}
            {S.links.map(({ a, b, len }, i) => (
              <line key={i} className={`sg-link sg-link-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={MINT} strokeWidth={L.line} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len} />
            ))}
            {/* The signal icon: grey slots with white bars on top. */}
            {S.bars.map((b, i) => (
              <g key={i}>
                <rect className="sg-slot" x={b.x} y={b.y} width={BAR} height={b.h} rx={20} fill="#333336" />
                <rect className={`sg-bar sg-bar-${i}`} x={b.x} y={b.y} width={BAR} height={b.h} rx={20} fill="#ffffff" />
              </g>
            ))}
            {[...S.path.map((p, i) => ({ p, cls: `sg-lit sg-lit-${i}` })), ...S.others.map(p => ({ p, cls: "" }))].map(({ p, cls }, i) => (
              <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`}>
                <g className={`sg-phone ${cls ? "" : "sg-other"}`} opacity={0}>
                  <rect className={cls} x={-L.pw / 2} y={-L.ph / 2} width={L.pw} height={L.ph} rx={L.pw * 0.28} fill="#161617" stroke="#48484a" strokeWidth={L.line * 0.6} />
                  <rect x={-L.pw * 0.18} y={-L.ph / 2 + L.ph * 0.09} width={L.pw * 0.36} height={L.ph * 0.06} rx={L.ph * 0.03} fill="#000" opacity={0.55} />
                </g>
              </g>
            ))}
            {[{ p: S.path[0], t: "You" }, { p: S.path[4], t: "Riya" }].map(({ p, t }) => (
              <text key={t} className="sg-label" opacity={0} x={p.x} y={p.y + L.ph / 2 + L.label * 1.5} textAnchor="middle" fill="#c7c7cc" fontSize={L.label} fontWeight={500}>{t}</text>
            ))}
          </svg>
          {NIGHT.map((t, i) => <p key={t} className={`sg-cap sg-cap-${i} ${CAP} text-[#f5f5f7]`} style={{ top: `${L.caption}%`, opacity: i ? 0 : 1 }}>{t}</p>)}
          <p className={`sg-end ${CAP} text-[#1d1d1f]`} style={{ top: `${L.caption}%`, opacity: 0 }}>Still connected.</p>
          <p className={`sg-still ${CAP} text-[#f5f5f7]`} style={{ top: `${L.caption}%`, opacity: 0 }}>No service. Still connected.</p>
        </div>
      </div>
    </div>
  )
}
