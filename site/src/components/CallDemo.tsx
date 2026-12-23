import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { asset } from "@/lib/site"
import { IPhone } from "@/components/Devices"
import { LuMic, LuMicOff, LuPhone, LuPhoneOff, LuVideo, LuVideoOff } from "react-icons/lu"

type Phase = "ringing" | "connecting" | "active" | "ended"

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Zoya's camera: real footage from the crowd. Only mounted while a video call is on. */
function LiveVideo({ className = "", mirror = false }: { className?: string; mirror?: boolean }) {
  return (
    <video src={asset("zoya-cam.mp4")} autoPlay muted loop playsInline preload="none"
      className={`h-full w-full object-cover ${mirror ? "-scale-x-100" : ""} ${className}`} />
  )
}

/** An incoming mesh call on a real-looking iPhone. Answer, mute, flip the camera, hang up. */
export function CallDemo() {
  const [phase, setPhase] = useState<Phase>("ringing")
  const [video, setVideo] = useState(false)
  const [muted, setMuted] = useState(false)
  const [secs, setSecs] = useState(0)
  const bars = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const rings = useRef<HTMLDivElement>(null)
  const pulse = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (phase === "connecting") { const id = setTimeout(() => setPhase("active"), 900); return () => clearTimeout(id) }
    if (phase === "ended") { const id = setTimeout(() => { setPhase("ringing"); setVideo(false); setMuted(false); setSecs(0) }, 1600); return () => clearTimeout(id) }
    if (phase === "active") { const id = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(id) }
  }, [phase])

  // Ripples around the avatar (and the answer button) only while it rings. Killed as soon as it stops.
  const ringing = phase === "ringing" || phase === "connecting"
  useEffect(() => {
    if (!ringing || reduced()) return
    const tweens: gsap.core.Tween[] = []
    if (rings.current) {
      tweens.push(gsap.fromTo(rings.current.children, { scale: 1, opacity: 0.6 }, { scale: 1.7, opacity: 0, duration: 2, ease: "power1.out", repeat: -1, stagger: 0.7 }))
    }
    if (pulse.current) {
      tweens.push(gsap.fromTo(pulse.current, { scale: 1, opacity: 0.55 }, { scale: 1.6, opacity: 0, duration: 1.6, ease: "power1.out", repeat: -1 }))
    }
    return () => { tweens.forEach(t => t.kill()) }
  }, [ringing, phase])

  // Voice waveform while talking.
  useEffect(() => {
    if (phase !== "active" || !bars.current) return
    if (reduced()) { gsap.set(bars.current.children, { scaleY: muted ? 0.15 : 0.5 }); return }
    const tw = gsap.to(bars.current.children, {
      scaleY: () => (muted ? 0.15 : 0.2 + Math.random()), duration: 0.18, ease: "sine.inOut",
      stagger: { each: 0.03, repeat: -1, yoyo: true, repeatRefresh: true },
    })
    return () => { tw.kill() }
  }, [phase, muted])

  useEffect(() => {
    if (!screen.current || reduced()) return
    const tw = gsap.fromTo(screen.current.querySelectorAll(".swap"), { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, stagger: 0.04, ease: "power3.out" })
    return () => { tw.kill() }
  }, [phase, video])

  const answer = (withVideo: boolean) => { setVideo(withVideo); setPhase("connecting") }
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
  const status = { ringing: "2 hops away · encrypted", connecting: "Connecting through 2 phones", active: `${time} · via mesh`, ended: "Call ended" }[phase]
  const onVideo = phase === "active" && video

  return (
    <div className="flex flex-col items-center">
      <IPhone className="w-[min(300px,78vw)]">
        <div ref={screen} className="absolute inset-0 flex flex-col items-center bg-black px-4 pb-[12%] pt-[22%] text-white">
          {onVideo && (
            <>
              <div className="absolute inset-0"><LiveVideo /></div>
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.5)_0%,rgba(0,0,0,0.05)_35%,rgba(0,0,0,0.85)_100%)]" />
              <div className="swap absolute right-3 top-[9%] h-24 w-16 overflow-hidden rounded-xl border border-white/25">
                <LiveVideo mirror className="object-[30%_50%] brightness-75" />
              </div>
            </>
          )}

          <span className="relative text-[11px] tracking-wide text-white/55">{phase === "ringing" ? "NoBars video call" : "NoBars"}</span>

          <div className={`relative flex flex-1 flex-col items-center ${onVideo ? "justify-end" : "justify-center"}`}>
            {!onVideo && (
              <div className="swap relative flex size-28 items-center justify-center">
                {ringing && (
                  <div ref={rings} aria-hidden className="absolute inset-0">
                    <span className="absolute inset-0 rounded-full border border-white/30 opacity-0" />
                    <span className="absolute inset-0 rounded-full border border-white/20 opacity-0" />
                  </div>
                )}
                <div className={`flex size-20 items-center justify-center rounded-full text-[28px] font-semibold transition-colors duration-500 ${phase === "ended" ? "bg-white/10 text-white/50" : "bg-white text-black"}`}>Z</div>
              </div>
            )}
            <p className="swap relative mt-5 text-[22px] font-semibold [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]">Zoya</p>
            <p className="swap relative mt-0.5 text-[13px] tabular-nums text-white/65 [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]" aria-live="polite">{status}</p>
            {phase === "active" && (
              <div ref={bars} aria-hidden className="swap mt-4 flex h-7 items-center gap-[3px]">
                {Array.from({ length: 16 }, (_, i) => <span key={i} className="h-full w-[3px] origin-center scale-y-[0.2] rounded-full bg-white/80" />)}
              </div>
            )}
          </div>

          <div className="relative mt-6 flex h-14 items-center gap-5">
            {phase === "ringing" && <>
              <Btn label="Decline" className="bg-[#ff453a] text-white" onClick={() => setPhase("ended")}><LuPhoneOff className="size-5" /></Btn>
              <Btn label="Answer with video" className="bg-white/15 text-white" onClick={() => answer(true)}><LuVideo className="size-5" /></Btn>
              <Btn label="Answer" className="bg-[#30d158] text-black" onClick={() => answer(false)}>
                <span ref={pulse} aria-hidden className="absolute inset-0 rounded-full bg-[#30d158] opacity-0" />
                <LuPhone className="relative size-5" />
              </Btn>
            </>}
            {phase === "active" && <>
              <Btn label={muted ? "Unmute" : "Mute"} className={muted ? "bg-white text-black" : "bg-white/15 text-white"} onClick={() => setMuted(m => !m)}>
                {muted ? <LuMicOff className="size-5" /> : <LuMic className="size-5" />}
              </Btn>
              <Btn label={video ? "Camera off" : "Camera on"} className={video ? "bg-white text-black" : "bg-white/15 text-white"} onClick={() => setVideo(v => !v)}>
                {video ? <LuVideo className="size-5" /> : <LuVideoOff className="size-5" />}
              </Btn>
              <Btn label="End" className="bg-[#ff453a] text-white" onClick={() => setPhase("ended")}><LuPhoneOff className="size-5" /></Btn>
            </>}
            {phase === "connecting" && <span className="text-[12px] text-white/45">Ringing through the crowd</span>}
          </div>
        </div>
      </IPhone>
      <p className="mt-6 text-[14px] text-mute">{phase === "ringing" ? "Tap a button to answer. It's a demo." : "No internet. Just phones."}</p>
    </div>
  )
}

function Btn({ children, label, className, onClick }: { children: React.ReactNode; label: string; className: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className={`swap relative flex size-12 cursor-pointer items-center justify-center rounded-full transition-transform duration-200 hover:scale-110 active:scale-95 ${className}`}>
      {children}
    </button>
  )
}
