import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuPlay, LuPause, LuVolume2, LuVolumeX, LuMaximize, LuRotateCcw } from "react-icons/lu"

/**
 * MacBook that opens as you scroll (in the style of Aceternity's MacbookScroll),
 * playing the 16:10 launch film edge to edge on its screen.
 */
export function MacbookFilm({ src, poster }: { src: string; poster: string }) {
  const root = useRef<HTMLDivElement>(null)
  const v = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)
  const [buf, setBuf] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  useGSAP(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) { gsap.set(".mb-lid", { rotateX: 0 }); return }
    const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top 85%", end: "top 15%", scrub: 0.6 } })
    tl.fromTo(".mb-lid", { rotateX: -88 }, { rotateX: 0, ease: "power2.out" }, 0)
      .fromTo(".mb-all", { scale: 0.82, y: 80 }, { scale: 1, y: 0, ease: "power2.out" }, 0)
      .fromTo(".mb-glow", { opacity: 0 }, { opacity: 1 }, 0.3)
  }, { scope: root })

  // Play silently in view, pause when scrolled away.
  useEffect(() => {
    const el = v.current!
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) el.pause()
    }, { threshold: 0.2 })
    io.observe(el)
    const on = () => { setT(el.currentTime); if (el.buffered.length) setBuf(el.buffered.end(el.buffered.length - 1)) }
    const meta = () => setDur(el.duration || 0)
    const play = () => { setPlaying(true); setEnded(false) }
    const pause = () => setPlaying(false)
    const end = () => { setPlaying(false); setEnded(true) }
    el.addEventListener("timeupdate", on); el.addEventListener("progress", on); el.addEventListener("loadedmetadata", meta)
    el.addEventListener("play", play); el.addEventListener("pause", pause); el.addEventListener("ended", end)
    return () => { io.disconnect(); el.removeEventListener("timeupdate", on); el.removeEventListener("progress", on); el.removeEventListener("loadedmetadata", meta)
      el.removeEventListener("play", play); el.removeEventListener("pause", pause); el.removeEventListener("ended", end) }
  }, [])

  const playWithSound = () => {
    const el = v.current!
    el.currentTime = 0; el.muted = false
    void el.play(); setMuted(false); setStarted(true)
  }
  const toggle = () => { const el = v.current!; el.muted = !el.muted; setMuted(el.muted) }
  const playPause = () => { const el = v.current!; if (ended) { el.currentTime = 0 } if (el.paused) void el.play(); else el.pause() }
  const frac = (clientX: number) => { const r = bar.current!.getBoundingClientRect(); return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) }
  const seekTo = (clientX: number) => { const el = v.current!; if (!dur) return; el.currentTime = frac(clientX) * dur; setT(el.currentTime) }
  const fmt = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`
  const fullscreen = () => { const el = v.current!; el.muted = false; setMuted(false); setStarted(true); void el.play(); void el.requestFullscreen?.() }

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[860px] [perspective:2400px]">
      <div className="mb-glow pointer-events-none absolute inset-x-16 top-16 -bottom-6 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(140,120,255,0.16),transparent)] blur-3xl" />
      <div className="mb-all origin-bottom">
        {/* Lid: thin space-black bezel, machined edge */}
        <div className="mb-lid relative mx-auto w-[84%] origin-bottom [transform-style:preserve-3d]">
          <div className="relative rounded-t-[16px] rounded-b-[4px] bg-[linear-gradient(180deg,#2c2c2f_0%,#18181a_100%)] p-[5px] pb-[9px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14),inset_0_1px_0_rgba(255,255,255,0.22),0_30px_80px_-24px_rgba(0,0,0,0.95)]">
            <div className="group/screen relative aspect-[16/10] overflow-hidden rounded-[11px] bg-black ring-1 ring-black">
              {/* notch */}
              <div className="absolute left-1/2 top-0 z-20 flex h-[10px] w-[13%] -translate-x-1/2 items-center justify-center rounded-b-[6px] bg-black">
                <span className="h-[3px] w-[3px] rounded-full bg-[#1d2a3a]" />
              </div>
              <video ref={v} src={src} poster={poster} muted playsInline preload="metadata" onClick={() => started && playPause()}
                className="block h-full w-full cursor-pointer object-cover" />
              {!started && (
                <button type="button" onClick={playWithSound} aria-label="Play the film with sound"
                  className="group absolute inset-0 z-10 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/30">
                  <span className="flex items-center gap-2.5 rounded-full bg-white/90 py-3 pl-4 pr-5 text-[14px] font-semibold text-black shadow-2xl backdrop-blur transition-transform duration-300 group-hover:scale-105">
                    <LuPlay className="h-4 w-4" /> Play with sound
                  </span>
                </button>
              )}
              {ended && (
                <button type="button" onClick={playPause} className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 backdrop-blur-[2px]">
                  <span className="flex items-center gap-2 rounded-full bg-white/90 px-5 py-2.5 text-[14px] font-semibold text-black"><LuRotateCcw className="h-4 w-4" /> Watch again</span>
                </button>
              )}
              {started && (
                <div className="group/ctl absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 pb-2 pt-8 opacity-100 transition-opacity duration-300 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/screen:opacity-100"
                  style={!playing ? { opacity: 1 } : undefined}>
                  {/* progress */}
                  <div ref={bar} className="relative h-4 cursor-pointer touch-none"
                    onPointerDown={e => { dragging.current = true; (e.target as HTMLElement).setPointerCapture(e.pointerId); seekTo(e.clientX) }}
                    onPointerMove={e => { setHover(frac(e.clientX)); if (dragging.current) seekTo(e.clientX) }}
                    onPointerUp={() => { dragging.current = false }}
                    onPointerLeave={() => setHover(null)}>
                    <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/25 transition-[height] group-hover/ctl:h-[5px]">
                      <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${dur ? (buf / dur) * 100 : 0}%` }} />
                      {hover !== null && <div className="absolute inset-y-0 left-0 rounded-full bg-white/20" style={{ width: `${hover * 100}%` }} />}
                      <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${dur ? (t / dur) * 100 : 0}%` }} />
                    </div>
                    <div className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-white shadow transition-transform group-hover/ctl:scale-100"
                      style={{ left: `${dur ? (t / dur) * 100 : 0}%` }} />
                    {hover !== null && dur > 0 && (
                      <div className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] tabular-nums text-white" style={{ left: `${hover * 100}%` }}>{fmt(hover * dur)}</div>
                    )}
                  </div>
                  {/* buttons */}
                  <div className="mt-1 flex items-center gap-1 text-white">
                    <button type="button" onClick={playPause} aria-label={playing ? "Pause" : "Play"} className="rounded-full p-1.5 transition-colors hover:bg-white/15">
                      {ended ? <LuRotateCcw className="h-4 w-4" /> : playing ? <LuPause className="h-4 w-4" /> : <LuPlay className="h-4 w-4" />}
                    </button>
                    <button type="button" onClick={toggle} aria-label={muted ? "Unmute" : "Mute"} className="rounded-full p-1.5 transition-colors hover:bg-white/15">
                      {muted ? <LuVolumeX className="h-4 w-4" /> : <LuVolume2 className="h-4 w-4" />}
                    </button>
                    <span className="ml-1 text-[11px] tabular-nums text-white/85">{fmt(t)} / {fmt(dur)}</span>
                    <button type="button" onClick={fullscreen} aria-label="Full screen" className="ml-auto rounded-full p-1.5 transition-colors hover:bg-white/15">
                      <LuMaximize className="h-4 w-4" />
                    </button>
                  </div>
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
