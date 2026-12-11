import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuSmartphone, LuLock, LuLockOpen, LuEyeOff } from "react-icons/lu"

const steps = [
  { n: "01", t: "Phones link up.", d: "Every NoBars phone nearby connects over Bluetooth." },
  { n: "02", t: "Messages hop.", d: "Strangers carry it sealed. They can't read it." },
  { n: "03", t: "They hear you.", d: "Only your group can open it. Up to ten hops." },
]
const nodes = [
  { l: "You", kind: "you" },
  { l: "Stranger", kind: "stranger" },
  { l: "Stranger", kind: "stranger" },
  { l: "Stranger", kind: "stranger" },
  { l: "Your friend", kind: "friend" },
] as const

function Node({ i, l, kind }: { i: number; l: string; kind: string }) {
  return (
    <div className="relative flex flex-col items-center gap-3">
      <div className={`hop-node hop-node-${i} relative flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/15 bg-[#0b0b0c] text-white/60 md:h-[72px] md:w-[72px]`}>
        <LuSmartphone className="h-6 w-6" />
        {kind === "stranger" && (
          <span className={`hop-badge hop-badge-${i} absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#151517] text-white/70 opacity-0`}>
            <LuEyeOff className="h-3 w-3" />
          </span>
        )}
      </div>
      <span className="relative z-10 bg-black px-1.5 text-[13px] text-white/45">{l}</span>
      {kind === "friend" && (
        <div className="hop-bubble absolute top-[calc(100%+12px)] right-1/2 translate-x-1/2 whitespace-nowrap rounded-2xl rounded-tr-md bg-white px-3.5 py-2 text-[13px] font-medium text-black opacity-0 md:right-0 md:translate-x-0">
          I'm by gate 4
        </div>
      )}
    </div>
  )
}

/** Pinned scene: a sealed message crosses strangers' phones and opens only for your friend. */
export function Hops() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add({ desk: "(min-width: 768px)", motion: "(prefers-reduced-motion: no-preference)" }, ctx => {
      const { desk, motion } = ctx.conditions as { desk: boolean; motion: boolean }
      if (!motion) {
        gsap.set(".hop-fill", { scaleX: 1, scaleY: 1 }); gsap.set(".hop-node", { backgroundColor: "#fff", color: "#000" })
        gsap.set(".hop-badge, .hop-bubble", { opacity: 1 }); gsap.set(".hop-packet", { opacity: 0 }); return
      }
      const axis = desk ? { fill: { scaleX: 1 }, pkt: { left: "100%" } } : { fill: { scaleY: 1 }, pkt: { top: "100%" } }
      const tl = gsap.timeline({ scrollTrigger: desk
        ? { trigger: root.current, start: "top top", end: "+=1500", scrub: 0.6, anticipatePin: 1, pin: ".hops-pin" }
        : { trigger: ".hop-track", start: "top 70%", end: "bottom 45%", scrub: 0.6 } })
      gsap.set(".hop-step", { opacity: desk ? 0.25 : 1 })
      if (desk) gsap.set(".hop-step-0", { opacity: 1 })
      tl.to(".hop-fill", { ...axis.fill, ease: "none", duration: 4 }, 0)
        .to(".hop-packet", { ...axis.pkt, ease: "none", duration: 4 }, 0)
      nodes.forEach((n, i) => {
        tl.to(`.hop-node-${i}`, { backgroundColor: "#ffffff", color: "#000000", scale: 1.06, duration: 0.2 }, i)
        if (n.kind === "stranger") tl.to(`.hop-badge-${i}`, { opacity: 1, duration: 0.2 }, i)
      })
      tl.to(".hop-lock", { opacity: 0, duration: 0.15 }, 3.85).to(".hop-unlock", { opacity: 1, duration: 0.15 }, 3.85)
        .to(".hop-bubble", { opacity: 1, y: 0, duration: 0.3 }, 4)
      if (desk) tl.to(".hop-step-0", { opacity: 0.25, duration: 0.3 }, 1.2).to(".hop-step-1", { opacity: 1, duration: 0.3 }, 1.2)
        .to(".hop-step-1", { opacity: 0.25, duration: 0.3 }, 3.2).to(".hop-step-2", { opacity: 1, duration: 0.3 }, 3.2)
      gsap.set(".hop-bubble", { y: 6 })
    })
    return () => mm.revert()
  }, { scope: root })

  return (
    <section ref={root} id="how" className="relative scroll-mt-10">
      <div className="hops-pin flex min-h-screen flex-col justify-center py-24">
        <div className="mx-auto w-full max-w-6xl px-5">
          <h2 className="max-w-3xl text-[40px] font-semibold leading-[1.03] sm:text-[64px]"><span className="text-metal">The crowd is the network.</span></h2>
          <p className="mt-4 max-w-xl text-[18px] text-white/50">Any NoBars phone in range passes your message along. Nobody in between can read it.</p>

          <div className="mt-16 grid gap-14 md:mt-20 md:block">
            {/* Track: horizontal on desktop, vertical on phones. */}
            <div className="hop-track relative mx-auto w-fit md:w-full md:mb-28">
              <div className="absolute left-1/2 top-8 bottom-14 w-px -translate-x-1/2 bg-white/10 md:left-9 md:right-9 md:top-9 md:bottom-auto md:h-px md:w-auto md:translate-x-0" />
              <div className="hop-fill absolute left-1/2 top-8 bottom-14 w-px origin-top -translate-x-1/2 scale-y-0 bg-white md:left-9 md:right-9 md:top-9 md:bottom-auto md:h-px md:w-auto md:origin-left md:translate-x-0 md:scale-y-100 md:scale-x-0" />
              <div className="pointer-events-none absolute left-1/2 top-8 bottom-14 -translate-x-1/2 md:left-9 md:right-9 md:top-9 md:bottom-auto md:translate-x-0">
                <div className="hop-packet absolute left-0 top-0 z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-[0_0_28px_6px_rgba(255,255,255,0.35)]">
                  <LuLock className="hop-lock absolute h-3.5 w-3.5" />
                  <LuLockOpen className="hop-unlock absolute h-3.5 w-3.5 opacity-0" />
                </div>
              </div>
              <div className="relative flex flex-col items-center gap-10 pb-12 md:flex-row md:justify-between md:pb-0">
                {nodes.map((n, i) => <Node key={i} i={i} {...n} />)}
              </div>
            </div>

            <div className="grid gap-10 md:grid-cols-3">
              {steps.map((s, i) => (
                <div key={s.n} className={`hop-step hop-step-${i}`}>
                  <p className="font-mono text-[13px] text-white/35">{s.n}</p>
                  <h3 className="mt-2 text-[28px] font-semibold tracking-[-0.03em]">{s.t}</h3>
                  <p className="mt-2 text-[15px] text-white/50">{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
