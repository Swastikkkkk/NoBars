import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { LuSiren } from "react-icons/lu"

/** One tap floods your location: rings go out, everyone nearby gets the alert. */
export function SosBeacon() {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const loop = gsap.timeline({ paused: true })
    loop.fromTo(".sos-ring", { scale: 0.4, opacity: 0.5 }, { scale: 1.5, opacity: 0, duration: 2.8, ease: "power1.out", stagger: { each: 1.4, repeat: -1 } }, 0)
    ScrollTrigger.create({ trigger: root.current, start: "top bottom", end: "bottom top", onToggle: s => (s.isActive ? loop.play() : loop.pause()) })
    gsap.fromTo(".sos-toast", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", stagger: 0.25,
      scrollTrigger: { trigger: root.current, start: "top 85%", once: true } })
  }, { scope: root })
  return (
    <div ref={root} className="relative flex h-full w-full items-start justify-center pt-10">
      {[0, 1].map(i => <span key={i} className="sos-ring absolute top-[-8px] h-40 w-40 rounded-full border border-white/30" />)}
      <span className="sos-core relative flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#ff3b30] shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
        <LuSiren className="h-7 w-7" />
      </span>
      <div className="absolute bottom-4 left-1/2 w-[86%] -translate-x-1/2 space-y-1.5">
        {["SOS from Kabir · 80 m away", "Shared with 6 phones nearby"].map((t, i) => (
          <div key={t} className="sos-toast flex items-center gap-2 rounded-xl border border-white/10 bg-black/70 px-3 py-2 text-[12px] text-white/80 backdrop-blur">
            <span className={i === 0 ? "h-1.5 w-1.5 rounded-full bg-[#ff3b30]" : "h-1.5 w-1.5 rounded-full bg-[#40E09E]"} />{t}
          </div>
        ))}
      </div>
    </div>
  )
}
