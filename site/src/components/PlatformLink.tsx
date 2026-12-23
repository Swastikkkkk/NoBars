import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { FaApple } from "react-icons/fa"
import { SiAndroid } from "react-icons/si"

const kinds = ["Chat", "Location", "SOS", "Voice", "Video"]

/** iPhone and Android trading packets over one link, one after another. */
export function PlatformLink() {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const tl = gsap.timeline({ repeat: -1, scrollTrigger: { trigger: root.current, start: "top 90%", toggleActions: "play pause resume pause" } })
    kinds.forEach((_, i) => {
      const dir = i % 2 === 0 ? 1 : -1
      tl.set(`.pl-packet-${i}`, { left: dir > 0 ? "0%" : "100%", xPercent: -50, opacity: 0 })
        .to(`.pl-packet-${i}`, { opacity: 1, duration: 0.2 })
        .to(`.pl-packet-${i}`, { left: dir > 0 ? "100%" : "0%", duration: 1.3, ease: "power2.inOut" }, "<")
        .to(`.pl-packet-${i}`, { opacity: 0, duration: 0.2 }, "-=0.2")
        .to(dir > 0 ? ".pl-android" : ".pl-iphone", { scale: 1.08, duration: 0.15, yoyo: true, repeat: 1 }, "-=0.15")
    })
  }, { scope: root })
  return (
    <div ref={root} className="relative z-10 mt-8 flex items-center gap-4">
      <div className="pl-iphone flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]"><FaApple className="h-6 w-6 text-white/85" /></div>
      <div className="relative h-px flex-1 border-t border-dashed border-white/20">
        {kinds.map((k, i) => (
          <span key={k} className={`pl-packet-${i} absolute -top-3.5 whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-black opacity-0`}>{k}</span>
        ))}
      </div>
      <div className="pl-android flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]"><SiAndroid className="h-6 w-6 text-[#3ddc84]" /></div>
    </div>
  )
}
