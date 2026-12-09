import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuSparkles, LuPlay } from "react-icons/lu"
import { asset } from "@/lib/site"

export function Hero() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } })
    tl.from(".hero-word", { yPercent: 110, duration: 1.2, stagger: 0.07 }, 0.2)
      .from(".hero-fade", { y: 18, opacity: 0, filter: "blur(8px)", duration: 1, stagger: 0.1 }, 0.7)
      .from(".hero-video", { scale: 1.12, opacity: 0, duration: 2.2, ease: "power2.out" }, 0)
    gsap.to(".hero-video", { yPercent: 12, scale: 1.06, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true } })
    gsap.to(".hero-copy", { yPercent: -18, opacity: 0, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "70% top", scrub: true } })
  }, { scope: root })

  const line = (words: string[]) => words.map((w, i) => (
    <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom"><span className="hero-word inline-block">{w}&nbsp;</span></span>
  ))
  return (
    <section id="top" ref={root} className="relative flex min-h-[100svh] items-center justify-center overflow-hidden">
      <div className="absolute inset-0">
        <video className="hero-video h-full w-full object-cover" src={asset("hero.mp4")} poster={asset("hero-poster.jpg")} autoPlay muted loop playsInline preload="auto" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#050409]/80 via-[#050409]/25 to-[#050409]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(5,4,9,0.55)_75%)]" />
      </div>
      <div className="hero-copy relative mx-auto max-w-6xl px-5 pb-10 pt-28 text-center sm:px-8">
        <div className="hero-fade mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3.5 py-1.5 text-[13px] text-white/75 backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-white" /> Offline mesh for iPhone and Android
        </div>
        <h1 className="mt-7 text-[52px] font-semibold leading-[0.95] tracking-[-0.045em] text-white sm:text-[88px] lg:text-[112px]">
          {line(["Talk", "when", "there's"])}<br />{line(["no", "signal."])}
        </h1>
        <p className="hero-fade mx-auto mt-7 max-w-xl text-[17px] leading-relaxed text-white/65 sm:text-[19px]">
          At a sold-out show, the towers give up. NoBars turns every phone around you into the network. Chat, live location, SOS and calls. No internet.
        </p>
        <div className="hero-fade mt-9 flex flex-wrap items-center justify-center gap-3">
          <a href="#install" className="flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-black transition hover:bg-white/90">
            <LuSparkles className="h-4 w-4" /> Install in one prompt
          </a>
          <a href="#film" className="flex items-center gap-2 rounded-full border border-white/20 bg-black/30 px-6 py-3.5 text-[15px] font-medium text-white backdrop-blur-md transition hover:bg-white/10">
            <LuPlay className="h-4 w-4" /> Watch the film
          </a>
        </div>
        <div className="hero-fade mt-16 flex justify-center gap-12 text-white/50">
          {[["0", "bars needed"], ["10", "hops per message"], ["2", "platforms"]].map(([n, l]) => (
            <div key={l}><div className="text-[28px] font-semibold tracking-tight text-white">{n}</div><div className="text-[11px] uppercase tracking-[0.18em]">{l}</div></div>
          ))}
        </div>
      </div>
    </section>
  )
}
