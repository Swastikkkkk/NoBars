import { useRef, useState } from "react"
import { DemoModal } from "@/components/DemoModal"
import type { Tab } from "@/components/MockApp"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuArrowRight, LuPlay } from "react-icons/lu"
import { FaApple } from "react-icons/fa"
import { SiAndroid } from "react-icons/si"
import { MeshCanvas } from "@/components/MeshCanvas"
import { IPhone, AndroidPhone } from "@/components/Devices"
import { asset } from "@/lib/site"
import ShinyText from "@/components/ShinyText"
import { useLatestVersion } from "@/hooks/useLatestVersion"

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const [demo, setDemo] = useState<{ tab: Tab; android?: boolean } | null>(null)
  const version = useLatestVersion()
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } })
    tl.from(".hero-pill", { y: -10, opacity: 0, duration: 0.7 })
      .from(".hero-line", { yPercent: 110, opacity: 0, duration: 1.1, stagger: 0.12 }, "-=0.4")
      .from(".hero-sub", { y: 16, opacity: 0, duration: 0.8 }, "-=0.6")
      .from(".hero-cta > *", { y: 14, opacity: 0, duration: 0.7, stagger: 0.08 }, "-=0.5")
      .from(".hero-phone-l", { y: 120, rotate: -14, opacity: 0, duration: 1.4 }, "-=0.7")
      .from(".hero-phone-c", { y: 160, opacity: 0, duration: 1.4 }, "<0.08")
      .from(".hero-phone-r", { y: 120, rotate: 14, opacity: 0, duration: 1.4 }, "<0.08")
    // Phones fan out a little as you scroll away.
    gsap.to(".hero-phone-l", { xPercent: -10, rotate: -12, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 } })
    gsap.to(".hero-phone-r", { xPercent: 10, rotate: 12, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 } })
    gsap.to(".hero-phone-c", { yPercent: -8, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 } })
  }, { scope: root })

  return (
    <section ref={root} id="top" className="relative overflow-hidden pt-36 sm:pt-44">
      <MeshCanvas className="pointer-events-none absolute inset-0 h-full w-full opacity-80 [mask-image:radial-gradient(ellipse_at_50%_35%,black_30%,transparent_75%)]" />
      <div className="relative mx-auto max-w-5xl px-5 text-center">
        <a href="#features" className="hero-pill group mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3.5 text-[13px] backdrop-blur transition-colors hover:bg-white/[0.08]">
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-black">{version ?? "New"}</span>
          <ShinyText text="Live location sharing, iPhone and Android" speed={3} color="rgba(255,255,255,0.6)" shineColor="#ffffff" />
          <LuArrowRight className="h-3.5 w-3.5 text-white/50 transition group-hover:translate-x-0.5" />
        </a>
        <h1 className="text-[52px] font-semibold leading-[0.98] sm:text-[92px]">
          <span className="block overflow-hidden pb-1"><span className="hero-line text-metal block">No signal.</span></span>
          <span className="block overflow-hidden pb-2"><span className="hero-line block text-white/35">Still connected.</span></span>
        </h1>
        <p className="hero-sub mx-auto mt-6 max-w-xl text-balance text-[18px] leading-relaxed text-white/55 sm:text-[21px]">
          Chat, location, SOS and calls. No internet. No towers.
        </p>
        <div className="hero-cta mt-9 flex flex-wrap items-center justify-center gap-3">
          <a href="#install" className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[15px] font-medium text-black transition-colors hover:bg-white/90">
            Get NoBars <LuArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </a>
          <a href="#film" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3 text-[15px] text-white/85 transition-colors hover:bg-white/5">
            <LuPlay className="h-3.5 w-3.5" /> Watch the film
          </a>
        </div>
        <div className="hero-cta mt-6 flex items-center justify-center gap-5 text-[14px] text-white/55">
          <span className="inline-flex items-center gap-2"><FaApple className="h-[18px] w-[18px] text-white/70" /> iPhone</span>
          <span className="h-3 w-px bg-white/15" />
          <span className="inline-flex items-center gap-2"><SiAndroid className="h-[18px] w-[18px] text-[#3ddc84]" /> Android</span>
          <span className="h-3 w-px bg-white/15" />
          <span>Free</span>
        </div>
      </div>

      <div className="relative mx-auto mt-20 flex max-w-5xl items-end justify-center px-5 pb-0 [perspective:1600px]">
        <button type="button" onClick={() => setDemo({ tab: "chat" })} aria-label="Try the chat demo" className="hero-phone-l group relative z-0 -mr-10 hidden w-[230px] translate-y-10 -rotate-6 cursor-pointer sm:block">
          <IPhone src={asset("shots/chat.webp")} alt="Chat in NoBars on iPhone" className="transition-transform duration-500 group-hover:-translate-y-3" />
          <TryPill />
        </button>
        <button type="button" onClick={() => setDemo({ tab: "home" })} aria-label="Try the home screen demo" className="hero-phone-c group relative z-10 w-[270px] cursor-pointer sm:w-[300px]">
          <IPhone src={asset("shots/home.webp")} alt="NoBars home screen on iPhone" eager className="transition-transform duration-500 group-hover:-translate-y-3" />
          <TryPill />
        </button>
        <button type="button" onClick={() => setDemo({ tab: "map", android: true })} aria-label="Try the live map demo" className="hero-phone-r group relative z-0 -ml-10 hidden w-[230px] translate-y-10 rotate-6 cursor-pointer sm:block">
          <AndroidPhone src={asset("shots/map.webp")} alt="Live map in NoBars on Android" className="transition-transform duration-500 group-hover:-translate-y-3" />
          <TryPill />
        </button>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48 bg-gradient-to-t from-black to-transparent" />
      </div>
      <p className="relative z-30 -mt-6 pb-12 text-center text-[13px] text-white/45">Tap a phone to try it</p>
      {demo && <DemoModal tab={demo.tab} android={demo.android} onClose={() => setDemo(null)} />}
    </section>
  )
}

function TryPill() {
  return (
    <span className="pointer-events-none absolute left-1/2 top-[42%] z-30 -translate-x-1/2 scale-90 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-black opacity-0 shadow-2xl transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
      Tap to try
    </span>
  )
}
