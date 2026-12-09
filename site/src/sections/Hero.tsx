import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuArrowRight, LuApple } from "react-icons/lu"
import { DiAndroid } from "react-icons/di"
import { MeshCanvas } from "@/components/MeshCanvas"
import { Phone } from "@/components/Phone"
import { asset } from "@/lib/site"

export function Hero() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } })
    tl.from(".hero-pill", { y: 12, opacity: 0, duration: 0.7 })
      .from(".hero-line", { yPercent: 110, opacity: 0, duration: 1.1, stagger: 0.12 }, "-=0.4")
      .from(".hero-sub", { y: 16, opacity: 0, duration: 0.8 }, "-=0.6")
      .from(".hero-cta > *", { y: 14, opacity: 0, duration: 0.7, stagger: 0.08 }, "-=0.5")
      .from(".hero-phone-l", { y: 120, rotate: -14, opacity: 0, duration: 1.4 }, "-=0.7")
      .from(".hero-phone-c", { y: 160, opacity: 0, duration: 1.4 }, "<0.08")
      .from(".hero-phone-r", { y: 120, rotate: 14, opacity: 0, duration: 1.4 }, "<0.08")
    // Phones fan out a little as you scroll away.
    gsap.to(".hero-phone-l", { xPercent: -10, rotate: -12, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 1 } })
    gsap.to(".hero-phone-r", { xPercent: 10, rotate: 12, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 1 } })
    gsap.to(".hero-phone-c", { yPercent: -8, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 1 } })
  }, { scope: root })

  return (
    <section ref={root} id="top" className="relative overflow-hidden pt-36 sm:pt-44">
      <MeshCanvas className="pointer-events-none absolute inset-0 h-full w-full opacity-80 [mask-image:radial-gradient(ellipse_at_50%_35%,black_30%,transparent_75%)]" />
      <div className="relative mx-auto max-w-5xl px-5 text-center">
        <div className="hero-pill mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[13px] text-white/70 backdrop-blur">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#30d158] opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#30d158]" /></span>
          Version 1.2 · video calls over Bluetooth
        </div>
        <h1 className="mt-7 text-[52px] font-semibold leading-[0.98] sm:text-[92px]">
          <span className="block overflow-hidden pb-1"><span className="hero-line text-metal block">No signal.</span></span>
          <span className="block overflow-hidden pb-2"><span className="hero-line block text-white/35">Still connected.</span></span>
        </h1>
        <p className="hero-sub mx-auto mt-7 max-w-xl text-[18px] leading-relaxed text-white/60 sm:text-[20px]">
          NoBars turns the phones around you into the network. Messages, live location, SOS, voice and video calls, over Bluetooth and Wi-Fi. No internet. No towers.
        </p>
        <div className="hero-cta mt-9 flex flex-wrap items-center justify-center gap-3">
          <a href="#install" className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[15px] font-medium text-black transition-colors hover:bg-white/90">
            Get NoBars <LuArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </a>
          <a href="#how" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3 text-[15px] text-white/85 transition-colors hover:bg-white/5">
            See how it works
          </a>
        </div>
        <div className="hero-cta mt-5 flex items-center justify-center gap-5 text-[13px] text-white/40">
          <span className="inline-flex items-center gap-1.5"><LuApple className="h-4 w-4" /> iPhone</span>
          <span className="h-3 w-px bg-white/15" />
          <span className="inline-flex items-center gap-1.5"><DiAndroid className="h-4 w-4" /> Android</span>
          <span className="h-3 w-px bg-white/15" />
          <span>Free and open source</span>
        </div>
      </div>

      <div className="relative mx-auto mt-20 flex max-w-5xl items-end justify-center px-5 pb-0 [perspective:1600px]">
        <Phone src={asset("shots/chat.webp")} alt="Chat in NoBars" className="hero-phone-l relative z-0 -mr-10 hidden w-[230px] translate-y-10 -rotate-6 sm:block" />
        <Phone src={asset("shots/home.webp")} alt="NoBars home screen" eager className="hero-phone-c relative z-10 w-[270px] sm:w-[300px]" />
        <Phone src={asset("shots/map.webp")} alt="Live map in NoBars" className="hero-phone-r relative z-0 -ml-10 hidden w-[230px] translate-y-10 rotate-6 sm:block" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48 bg-gradient-to-t from-black to-transparent" />
      </div>
    </section>
  )
}
