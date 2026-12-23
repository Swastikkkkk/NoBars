import { useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useGSAP } from "@gsap/react"
import { LuEyeOff, LuLock, LuLockOpen } from "react-icons/lu"
import { cn } from "@/lib/utils"

gsap.registerPlugin(ScrollTrigger)

const ROWS = [
  { t: "Phones link up.", d: "Every NoBars phone nearby connects over Bluetooth and Wi-Fi. No towers, no routers.", tag: "Bluetooth + Wi-Fi" },
  { t: "Messages hop.", d: "Strangers' phones carry it sealed. They can't read it, and they never see it.", tag: "Sealed in transit" },
  { t: "Your group opens it.", d: "Only phones with your group code can read it. Up to ten hops, about 10 to 30 m each.", tag: "Opened by Riya" },
]

// Diagram in a 500 x 400 box; HTML overlays use the same numbers as percentages.
const W = 500, H = 400, PW = 44, PH = 76
const NODES = [
  { l: "You", x: 60, y: 230 },
  { l: "Stranger", x: 155, y: 185 },
  { l: "Stranger", x: 250, y: 165 },
  { l: "Stranger", x: 345, y: 185 },
  { l: "Riya", x: 440, y: 230 },
]
const LIT_LINKS = [0, 2, 4] // links lit per step
const PACKET = [0, 2, 4] // node the packet sits on per step
const px = (x: number) => `${(x / W) * 100}%`
const py = (y: number) => `${(y / H) * 100}%`
const EASE = "duration-500 ease-out motion-reduce:transition-none"

function Diagram({ at }: { at: number }) {
  const pkt = NODES[PACKET[at]]
  return (
    <div className="relative aspect-[5/4] w-full select-none overflow-hidden rounded-[2rem] bg-panel" role="img" aria-label={`${ROWS[at].t} ${ROWS[at].d}`}>
      <p className="eyebrow absolute left-5 top-4 md:left-7 md:top-6">{ROWS[at].tag}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
        {NODES.slice(1).map((b, i) => {
          const a = NODES[i]
          const lit = i < LIT_LINKS[at]
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={2} strokeDasharray="3 6" strokeLinecap="round" className="stroke-line" />
              {/* Lit overlay draws itself in via stroke-dashoffset; later links wait for earlier ones. */}
              <line
                x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={3} strokeLinecap="round" pathLength={1} strokeDasharray={1}
                strokeDashoffset={lit ? 0 : 1}
                className={cn("stroke-mint transition-[stroke-dashoffset]", EASE)}
                style={{ transitionDelay: lit ? `${i * 0.18}s` : "0s" }}
              />
            </g>
          )
        })}
        {NODES.map((n, i) => {
          const lit = (i === 0 && at > 0) || (i === 4 && at === 2)
          return (
            <g key={i} transform={`translate(${n.x} ${n.y})`}>
              <rect x={-PW / 2} y={-PH / 2} width={PW} height={PH} rx={11} strokeWidth={1.5} className={cn("transition-colors", EASE, lit ? "fill-mint-fill stroke-mint-fill" : "fill-bg stroke-line")} />
              <rect x={-7} y={-PH / 2 + 6} width={14} height={4} rx={2} className="fill-line" />
            </g>
          )
        })}
      </svg>

      {NODES.map((n, i) => (
        <span key={i} className={cn("absolute -translate-x-1/2 whitespace-nowrap text-[12px] md:text-[14px]", i % 4 ? "text-mute" : "font-medium text-ink")} style={{ left: px(n.x), top: py(n.y + PH / 2 + 8) }}>
          {n.l}
        </span>
      ))}

      {/* Strangers can't read what they carry. */}
      {NODES.slice(1, 4).map((n, i) => (
        <span
          key={i}
          className={cn("absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-bg text-mute transition-[opacity,scale]", EASE, at > 0 ? "scale-100 opacity-100" : "scale-75 opacity-0")}
          style={{ left: px(n.x + PW / 2), top: py(n.y - PH / 2) }}
        >
          <LuEyeOff className="size-3.5" />
        </span>
      ))}

      {/* The sealed packet. */}
      <span
        className={cn("absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink text-bg ring-4 ring-panel transition-[left,top,opacity] duration-700 ease-out motion-reduce:transition-none", at ? "opacity-100" : "opacity-0")}
        style={{ left: px(pkt.x), top: py(pkt.y) }}
      >
        {at === 2 ? <LuLockOpen className="size-3.5" /> : <LuLock className="size-3.5" />}
      </span>

      {/* What Riya reads. */}
      <span
        className={cn("absolute right-[3%] whitespace-nowrap rounded-2xl rounded-tr-md bg-ink px-3 py-1.5 text-[13px] font-medium text-bg transition-[opacity,translate] md:text-[15px]", EASE, at === 2 ? "translate-y-0 opacity-100 delay-500" : "translate-y-1.5 opacity-0")}
        style={{ top: py(305) }}
      >
        I'm by gate 4
      </span>
    </div>
  )
}

/** How the mesh works: a list that drives the diagram, Lazarus OneFix style. */
export function Hops() {
  const root = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)
  const touched = useRef(false)

  // Walk through the three steps once when the section first shows up, until the reader takes over.
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const timers: number[] = []
      ScrollTrigger.create({
        trigger: ".hop-stage", start: "top 70%", once: true,
        onEnter: () => [1, 2].forEach((n, i) => timers.push(window.setTimeout(() => { if (!touched.current) setAt(n) }, 2200 + i * 2800))),
      })
      return () => timers.forEach(clearTimeout)
    })
  }, { scope: root })

  const pick = (i: number) => { touched.current = true; setAt(i) }

  return (
    <section ref={root} id="how" className="wrap scroll-mt-20 py-20 md:py-28">
      <h2 className="title reveal max-w-3xl">The crowd is the network.</h2>
      <p className="lede reveal mt-4 max-w-[40rem]">Any NoBars phone in range passes your message along. Nobody in between can read it.</p>

      <div className="mt-10 grid gap-x-20 gap-y-10 md:mt-12 lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] lg:items-center">
        <div className="hop-stage mx-auto w-full max-w-[40rem]">
          <Diagram at={at} />
        </div>
        <ol>
          {ROWS.map((r, i) => {
            const on = i === at
            return (
              <li key={r.t} className="border-t border-line last:border-b">
                <button type="button" onClick={() => pick(i)} aria-expanded={on} className="group flex w-full items-baseline gap-5 py-5 text-left">
                  <span className="eyebrow w-6 shrink-0">0{i + 1}</span>
                  <span className={cn("text-2xl font-semibold tracking-tight transition-colors md:text-3xl", on ? "text-ink" : "text-mute group-hover:text-ink")}>{r.t}</span>
                </button>
                <div className={cn("grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} inert={!on}>
                  <p className="overflow-hidden text-lg leading-snug text-dim md:text-xl">
                    <span className="block pb-6 pl-11">{r.d}</span>
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
