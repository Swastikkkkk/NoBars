import { useRef, useState } from "react"
import { DemoModal } from "@/components/DemoModal"
import type { Tab } from "@/components/MockApp"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuArrowRight, LuPlay } from "react-icons/lu"
import { FaApple, FaGithub } from "react-icons/fa"
import { SiAndroid } from "react-icons/si"
import { MeshCanvas } from "@/components/MeshCanvas"
import { IPhone, AndroidPhone } from "@/components/Devices"
import { asset, REPO } from "@/lib/site"
import { useLatestVersion } from "@/hooks/useLatestVersion"

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const [demo, setDemo] = useState<{ tab: Tab; android?: boolean } | null>(null)
  const version = useLatestVersion()
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } })
    tl.from(".hero-word", { yPercent: 105, duration: 1.1, stagger: 0.07 })
      .from(".hero-fade", { y: 18, opacity: 0, duration: 0.9, stagger: 0.08 }, "-=0.75")
      .from(".hero-phone-c", { y: 140, opacity: 0, duration: 1.3 }, "-=0.9")
      .from(".hero-phone-l", { y: 110, x: 40, rotate: 0, opacity: 0, duration: 1.3 }, "<0.06")
      .from(".hero-phone-r", { y: 110, x: -40, rotate: 0, opacity: 0, duration: 1.3 }, "<")
    const st = { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 }
    gsap.to(".hero-phone-l", { xPercent: -8, rotate: -11, scrollTrigger: st })
    gsap.to(".hero-phone-r", { xPercent: 8, rotate: 11, scrollTrigger: st })
    gsap.to(".hero-phone-c", { yPercent: -6, scrollTrigger: st })
  }, { scope: root })

  const words = (s: string) => s.split(" ").map((w, i) => (
    <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom"><span className="hero-word inline-block">{w}&nbsp;</span></span>
  ))

  return (
    <section ref={root} id="top" className="relative overflow-hidden pt-28 md:pt-[15svh]">
      <MeshCanvas className="pointer-events-none absolute inset-0 h-full w-full opacity-40 [mask-image:radial-gradient(ellipse_at_70%_45%,black_25%,transparent_70%)]" />
      <div className="wrap relative grid items-center gap-14 pb-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8 lg:pb-24">
        <div>
          <a href="#features" className="hero-fade group mb-8 inline-flex items-center gap-2.5 text-[15px] text-dim transition-colors hover:text-ink">
            <i className="size-1.5 rounded-[2px] bg-mint-fill" />
            <span><b className="font-semibold text-ink">{version ?? "New"}</b> · Live location on iPhone and Android</span>
            <LuArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </a>
          <h1 className="display !text-[clamp(3rem,5.1vw,5.5rem)]">
            <span className="block">{words("No signal.")}</span>
            <span className="block text-mute sm:whitespace-nowrap">{words("Still connected.")}</span>
          </h1>
          <p className="hero-fade mt-6 max-w-[30rem] text-xl leading-snug text-ink md:text-[1.6rem]">
            Chat, live location, SOS and calls between phones. No internet, no towers.
          </p>
          <div className="hero-fade mt-9 flex flex-wrap gap-3">
            <a href="#install" className="group inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-base font-medium text-bg transition hover:opacity-85">
              Get NoBars <LuArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </a>
            <a href="#film" className="inline-flex h-12 items-center gap-2 rounded-full border border-mute px-6 text-base font-medium text-ink transition hover:border-ink">
              <LuPlay className="size-4" /> Watch the film
            </a>
          </div>
          <ul className="hero-fade mt-9 flex flex-wrap gap-x-7 gap-y-3 text-[16px] font-medium md:text-lg">
            <li className="flex items-center gap-2"><FaApple className="size-6" /> iPhone</li>
            <li className="flex items-center gap-2"><SiAndroid className="size-6 text-[#3ddc84]" /> Android</li>
            <li><a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:underline hover:underline-offset-4"><FaGithub className="size-6" /> Free and open source</a></li>
          </ul>
        </div>

        <div className="relative">
          <div className="relative mx-auto flex max-w-[560px] items-end justify-center">
            <button type="button" onClick={() => setDemo({ tab: "chat" })} aria-label="Try the chat demo" className="hero-phone-l group relative z-0 -mr-12 hidden w-[38%] translate-y-8 -rotate-6 cursor-pointer sm:block">
              <IPhone src={asset("shots/chat.webp")} alt="Chat in NoBars on iPhone" className="transition-transform duration-500 group-hover:-translate-y-3" />
              <TryPill />
            </button>
            <button type="button" onClick={() => setDemo({ tab: "home" })} aria-label="Try the home screen demo" className="hero-phone-c group relative z-10 w-[62%] max-w-[290px] cursor-pointer sm:w-[46%]">
              <IPhone src={asset("shots/home.webp")} alt="NoBars home screen on iPhone" eager className="transition-transform duration-500 group-hover:-translate-y-3" />
              <TryPill />
            </button>
            <button type="button" onClick={() => setDemo({ tab: "map", android: true })} aria-label="Try the live map demo" className="hero-phone-r group relative z-0 -ml-12 hidden w-[38%] translate-y-8 rotate-6 cursor-pointer sm:block">
              <AndroidPhone src={asset("shots/map.webp")} alt="Live map in NoBars on Android" className="transition-transform duration-500 group-hover:-translate-y-3" />
              <TryPill />
            </button>
          </div>
          <p className="hero-fade mt-8 text-center text-[15px] text-mute">Tap a phone to try it</p>
        </div>
      </div>
      {demo && <DemoModal tab={demo.tab} android={demo.android} onClose={() => setDemo(null)} />}
    </section>
  )
}

function TryPill() {
  return (
    <span className="pointer-events-none absolute left-1/2 top-[42%] z-30 -translate-x-1/2 scale-90 rounded-full bg-ink px-4 py-2 text-[14px] font-semibold text-bg opacity-0 shadow-2xl transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
      Tap to try
    </span>
  )
}
