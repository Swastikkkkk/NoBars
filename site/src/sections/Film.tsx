import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuPlay, LuVolume2, LuVolumeX } from "react-icons/lu"
import { asset } from "@/lib/site"

/** The launch film, right under the hero: plays silently in view, tap for sound. */
export function Film() {
  const root = useRef<HTMLElement>(null)
  const v = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const el = v.current!
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { void el.play().catch(() => {}) } else el.pause()
    }, { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    gsap.fromTo(".film-frame", { scale: 0.86, y: 60, opacity: 0.4 }, {
      scale: 1, y: 0, opacity: 1, ease: "none",
      scrollTrigger: { trigger: root.current, start: "top 95%", end: "top 25%", scrub: 1 },
    })
  }, { scope: root })

  const withSound = () => {
    const el = v.current; if (!el) return
    el.muted = false; el.currentTime = 0; void el.play(); setMuted(false); setStarted(true)
  }
  const toggle = () => { const el = v.current; if (!el) return; el.muted = !el.muted; setMuted(el.muted) }

  return (
    <section ref={root} id="film" className="relative mx-auto max-w-6xl scroll-mt-20 px-5 pb-10 pt-6">
      <div className="text-center">
        <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">The launch film</p>
        <h2 className="mt-3 text-[32px] font-semibold leading-[1.05] sm:text-[44px]"><span className="text-metal">Sixty thousand people. One tower.</span></h2>
      </div>
      <div className="film-frame relative mx-auto mt-10 w-full max-w-[380px]">
        <div className="pointer-events-none absolute -inset-16 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.08),transparent)]" />
        <div className="relative overflow-hidden rounded-[2.6rem] bg-black p-[6px] shadow-[0_50px_140px_-30px_rgba(0,0,0,1),inset_0_0_0_1px_rgba(255,255,255,0.14)] [background:linear-gradient(145deg,#3a3a3c,#151516_40%,#2c2c2e)]">
          <div className="relative overflow-hidden rounded-[2.2rem]">
            <video ref={v} className="block aspect-[9/16] w-full object-cover" src={asset("film.mp4")} poster={asset("film-poster.jpg")}
              muted loop playsInline preload="metadata" />
            {!started && (
              <button type="button" onClick={withSound} aria-label="Play with sound"
                className="group absolute inset-0 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/25">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/90 text-black shadow-2xl backdrop-blur transition-transform duration-300 group-hover:scale-110">
                  <LuPlay className="ml-1 h-7 w-7" />
                </span>
              </button>
            )}
          </div>
        </div>
        {started && (
          <button type="button" onClick={toggle}
            className="absolute bottom-6 right-6 flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-[13px] font-semibold text-black backdrop-blur transition-colors hover:bg-white">
            {muted ? <LuVolumeX className="h-4 w-4" /> : <LuVolume2 className="h-4 w-4" />}{muted ? "Sound on" : "Mute"}
          </button>
        )}
      </div>
    </section>
  )
}
