import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuPlay, LuVolume2, LuVolumeX, LuMaximize } from "react-icons/lu"

/**
 * MacBook that opens as you scroll (in the style of Aceternity's MacbookScroll),
 * playing the launch film on its screen. The film is vertical, so it sits at
 * full height with a blurred copy of itself behind, never cropped.
 */
export function MacbookFilm({ src, poster }: { src: string; poster: string }) {
  const root = useRef<HTMLDivElement>(null)
  const v = useRef<HTMLVideoElement>(null)
  const bg = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [muted, setMuted] = useState(true)

  useGSAP(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) { gsap.set(".mb-lid", { rotateX: 0 }); return }
    const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top 85%", end: "top 15%", scrub: 1 } })
    tl.fromTo(".mb-lid", { rotateX: -88 }, { rotateX: 0, ease: "power2.out" }, 0)
      .fromTo(".mb-all", { scale: 0.82, y: 80 }, { scale: 1, y: 0, ease: "power2.out" }, 0)
      .fromTo(".mb-glow", { opacity: 0 }, { opacity: 1 }, 0.3)
  }, { scope: root })

  // Play silently in view, pause when scrolled away.
  useEffect(() => {
    const el = v.current!, b = bg.current!
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { void el.play().catch(() => {}); void b.play().catch(() => {}) } else { el.pause(); b.pause() }
    }, { threshold: 0.4 })
    io.observe(el)
    const sync = () => { if (Math.abs(b.currentTime - el.currentTime) > 0.3) b.currentTime = el.currentTime }
    el.addEventListener("timeupdate", sync)
    return () => { io.disconnect(); el.removeEventListener("timeupdate", sync) }
  }, [])

  const playWithSound = () => {
    const el = v.current!, b = bg.current!
    el.currentTime = 0; b.currentTime = 0; el.muted = false
    void el.play(); void b.play(); setMuted(false); setStarted(true)
  }
  const toggle = () => { const el = v.current!; el.muted = !el.muted; setMuted(el.muted) }
  const fullscreen = () => { const el = v.current!; el.muted = false; setMuted(false); setStarted(true); void el.play(); void el.requestFullscreen?.() }

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[1180px] [perspective:2200px]">
      <div className="mb-glow pointer-events-none absolute inset-x-10 top-10 bottom-0 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.10),transparent)] blur-2xl" />
      <div className="mb-all origin-bottom">
        {/* Lid */}
        <div className="mb-lid relative mx-auto w-[86%] origin-bottom [transform-style:preserve-3d]">
          <div className="rounded-t-[22px] rounded-b-[6px] bg-[linear-gradient(180deg,#2a2a2d,#141416)] p-[10px] pb-[18px] shadow-[0_0_0_1px_rgba(255,255,255,0.10),0_40px_120px_-20px_rgba(0,0,0,1)]">
            <div className="relative aspect-[16/10] overflow-hidden rounded-[10px] bg-black">
              {/* notch */}
              <div className="absolute left-1/2 top-0 z-20 h-[14px] w-[16%] -translate-x-1/2 rounded-b-[8px] bg-[#141416]" />
              <video ref={bg} src={src} muted loop playsInline preload="metadata" aria-hidden
                className="absolute inset-0 h-full w-full scale-125 object-cover opacity-90 blur-3xl saturate-150" />
              <div className="absolute inset-0 bg-black/15" />
              <video ref={v} src={src} poster={poster} muted loop playsInline preload="metadata"
                className="relative mx-auto block h-full object-contain" />
              {!started && (
                <button type="button" onClick={playWithSound} aria-label="Play the film with sound"
                  className="group absolute inset-0 z-10 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/30">
                  <span className="flex items-center gap-3 rounded-full bg-white/90 py-3.5 pl-5 pr-6 text-[15px] font-semibold text-black shadow-2xl backdrop-blur transition-transform duration-300 group-hover:scale-105">
                    <LuPlay className="h-5 w-5" /> Play with sound
                  </span>
                </button>
              )}
              {started && (
                <div className="absolute bottom-4 right-4 z-10 flex gap-2">
                  <button type="button" onClick={toggle} className="flex items-center gap-2 rounded-full bg-black/60 px-3.5 py-2 text-[12px] font-medium text-white backdrop-blur transition-colors hover:bg-black/80">
                    {muted ? <LuVolumeX className="h-4 w-4" /> : <LuVolume2 className="h-4 w-4" />}{muted ? "Sound on" : "Mute"}
                  </button>
                  <button type="button" onClick={fullscreen} aria-label="Full screen" className="flex items-center rounded-full bg-black/60 px-3 py-2 text-white backdrop-blur transition-colors hover:bg-black/80">
                    <LuMaximize className="h-4 w-4" />
                  </button>
                </div>
              )}
              {/* screen glare */}
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.06),transparent_40%)]" />
            </div>
          </div>
        </div>
        {/* Base */}
        <div className="relative mx-auto h-[18px] w-full rounded-b-[18px] rounded-t-[4px] bg-[linear-gradient(180deg,#3a3a3d,#1b1b1d)] shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_30px_60px_-20px_rgba(0,0,0,0.9)]">
          <div className="absolute left-1/2 top-0 h-[7px] w-[16%] -translate-x-1/2 rounded-b-[8px] bg-[#111113]" />
        </div>
        <div className="mx-auto h-[6px] w-[92%] rounded-b-[14px] bg-[#0d0d0f]" />
      </div>
      <button type="button" onClick={fullscreen} className="mx-auto mt-8 flex items-center gap-2 text-[14px] text-white/55 transition-colors hover:text-white">
        <LuMaximize className="h-4 w-4" /> Watch full screen
      </button>
    </div>
  )
}
