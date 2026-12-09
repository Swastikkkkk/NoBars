import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuPlay, LuVolume2, LuVolumeX, LuMaximize } from "react-icons/lu"

/**
 * MacBook that opens as you scroll (in the style of Aceternity's MacbookScroll),
 * playing the 16:10 launch film edge to edge on its screen.
 */
export function MacbookFilm({ src, poster }: { src: string; poster: string }) {
  const root = useRef<HTMLDivElement>(null)
  const v = useRef<HTMLVideoElement>(null)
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
    const el = v.current!
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) void el.play().catch(() => {}); else el.pause()
    }, { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const playWithSound = () => {
    const el = v.current!
    el.currentTime = 0; el.muted = false
    void el.play(); setMuted(false); setStarted(true)
  }
  const toggle = () => { const el = v.current!; el.muted = !el.muted; setMuted(el.muted) }
  const fullscreen = () => { const el = v.current!; el.muted = false; setMuted(false); setStarted(true); void el.play(); void el.requestFullscreen?.() }

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[860px] [perspective:2400px]">
      <div className="mb-glow pointer-events-none absolute inset-x-16 top-16 -bottom-6 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(140,120,255,0.16),transparent)] blur-3xl" />
      <div className="mb-all origin-bottom">
        {/* Lid: thin space-black bezel, machined edge */}
        <div className="mb-lid relative mx-auto w-[84%] origin-bottom [transform-style:preserve-3d]">
          <div className="relative rounded-t-[16px] rounded-b-[4px] bg-[linear-gradient(180deg,#2c2c2f_0%,#18181a_100%)] p-[5px] pb-[9px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14),inset_0_1px_0_rgba(255,255,255,0.22),0_30px_80px_-24px_rgba(0,0,0,0.95)]">
            <div className="relative aspect-[16/10] overflow-hidden rounded-[11px] bg-black ring-1 ring-black">
              {/* notch */}
              <div className="absolute left-1/2 top-0 z-20 flex h-[10px] w-[13%] -translate-x-1/2 items-center justify-center rounded-b-[6px] bg-black">
                <span className="h-[3px] w-[3px] rounded-full bg-[#1d2a3a]" />
              </div>
              <video ref={v} src={src} poster={poster} muted loop playsInline preload="metadata"
                className="block h-full w-full object-cover" />
              {!started && (
                <button type="button" onClick={playWithSound} aria-label="Play the film with sound"
                  className="group absolute inset-0 z-10 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/30">
                  <span className="flex items-center gap-2.5 rounded-full bg-white/90 py-3 pl-4 pr-5 text-[14px] font-semibold text-black shadow-2xl backdrop-blur transition-transform duration-300 group-hover:scale-105">
                    <LuPlay className="h-4 w-4" /> Play with sound
                  </span>
                </button>
              )}
              {started && (
                <div className="absolute bottom-3 right-3 z-10 flex gap-1.5">
                  <button type="button" onClick={toggle} className="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur transition-colors hover:bg-black/80">
                    {muted ? <LuVolumeX className="h-3.5 w-3.5" /> : <LuVolume2 className="h-3.5 w-3.5" />}{muted ? "Sound on" : "Mute"}
                  </button>
                  <button type="button" onClick={fullscreen} aria-label="Full screen" className="flex items-center rounded-full bg-black/55 px-2.5 py-1.5 text-white backdrop-blur transition-colors hover:bg-black/80">
                    <LuMaximize className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {/* glass reflection */}
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(118deg,rgba(255,255,255,0.07)_0%,transparent_38%)]" />
            </div>
          </div>
          {/* hinge */}
          <div className="mx-auto h-[4px] w-[96%] rounded-b-[3px] bg-[linear-gradient(180deg,#0b0b0c,#232325)]" />
        </div>
        {/* Base: one slim machined aluminium lip */}
        <div className="relative mx-auto h-[11px] w-full rounded-b-[14px] rounded-t-[2px] bg-[linear-gradient(180deg,#5a5a5e_0%,#38383b_35%,#1f1f21_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_24px_40px_-18px_rgba(0,0,0,1)]">
          <div className="absolute left-1/2 top-0 h-[5px] w-[14%] -translate-x-1/2 rounded-b-[6px] bg-[linear-gradient(180deg,#151517,#2a2a2d)]" />
        </div>
        <div className="mx-auto h-[3px] w-[90%] rounded-b-[10px] bg-black/80 blur-[1px]" />
      </div>
      <button type="button" onClick={fullscreen} className="mx-auto mt-7 flex items-center gap-2 text-[13px] text-white/55 transition-colors hover:text-white">
        <LuMaximize className="h-4 w-4" /> Watch full screen
      </button>
    </div>
  )
}
