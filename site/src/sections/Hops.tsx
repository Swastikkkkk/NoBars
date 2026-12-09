import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuSmartphone } from "react-icons/lu"

const steps = [
  { n: "01", t: "Every phone listens.", d: "NoBars finds the phones in your group nearby over Bluetooth LE and peer-to-peer Wi-Fi. iPhones and Android phones link up with each other." },
  { n: "02", t: "Messages hop.", d: "Out of range? Your message is passed phone to phone, up to ten hops, sealed with your group key and signed so no one can fake it." },
  { n: "03", t: "They hear you.", d: "It lands on their phone in seconds. Same for live location, SOS, and calls: voice and video travel the same way." },
]

/** Pinned scene: a message travels across five phones as you scroll. */
export function Hops() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top top", end: "+=1800", scrub: 0.8, pin: ".hops-pin" } })
      gsap.set(".hop-step", { opacity: 0.25 })
      gsap.set(".hop-step-0", { opacity: 1 })
      tl.to(".hop-fill", { scaleX: 1, ease: "none", duration: 4 }, 0)
        .to(".hop-dot", { left: "100%", ease: "none", duration: 4 }, 0)
      ;[0, 1, 2, 3, 4].forEach(i => tl.to(`.hop-node-${i}`, { backgroundColor: "#ffffff", color: "#000000", scale: 1.08, duration: 0.2 }, i))
      tl.to(".hop-step-0", { opacity: 0.25, duration: 0.3 }, 1.3).to(".hop-step-1", { opacity: 1, duration: 0.3 }, 1.3)
        .to(".hop-step-1", { opacity: 0.25, duration: 0.3 }, 2.7).to(".hop-step-2", { opacity: 1, duration: 0.3 }, 2.7)
    })
    return () => mm.revert()
  }, { scope: root })

  return (
    <section ref={root} id="how" className="relative scroll-mt-10">
      <div className="hops-pin flex min-h-screen flex-col justify-center py-24">
        <div className="mx-auto w-full max-w-6xl px-5">
          <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">How it works</p>
          <h2 className="mt-4 max-w-3xl text-[40px] font-semibold leading-[1.03] sm:text-[64px]"><span className="text-metal">The crowd is the network.</span></h2>

          <div className="relative mt-20 mb-20 hidden md:block">
            <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-white/10" />
            <div className="hop-fill absolute left-0 right-0 top-1/2 h-px origin-left -translate-y-1/2 scale-x-0 bg-white" />
            <div className="hop-dot absolute left-0 top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_24px_6px_rgba(255,255,255,0.45)]" />
            <div className="relative flex justify-between">
              {["You", "Stranger", "Stranger", "Stranger", "Your friend"].map((l, i) => (
                <div key={i} className="flex flex-col items-center gap-3">
                  <div className={`hop-node-${i} flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-[#0b0b0c] text-white/70`}>
                    <LuSmartphone className="h-6 w-6" />
                  </div>
                  <span className="text-[13px] text-white/45">{l}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-14 grid gap-10 md:mt-0 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.n} className={`hop-step hop-step-${i}`}>
                <p className="font-mono text-[13px] text-white/35">{s.n}</p>
                <h3 className="mt-3 text-[24px] font-semibold">{s.t}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-white/55">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
