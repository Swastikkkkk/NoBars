import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { asset } from "@/lib/site"
import { LuMic, LuMicOff, LuPhone, LuPhoneOff, LuVideo, LuVideoOff } from "react-icons/lu"

type Phase = "ringing" | "connecting" | "active" | "ended"

/** Zoya's camera: real footage from the crowd, crisp and smooth. */
function LiveVideo({ className = "", mirror = false }: { className?: string; mirror?: boolean }) {
  return (
    <video src={asset("zoya-cam.mp4")} autoPlay muted loop playsInline preload="auto"
      className={`h-full w-full object-cover ${mirror ? "-scale-x-100" : ""} ${className}`} />
  )
}

export function CallDemo() {
  const [phase, setPhase] = useState<Phase>("ringing")
  const [video, setVideo] = useState(false)
  const [muted, setMuted] = useState(false)
  const [secs, setSecs] = useState(0)
  const bars = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (phase === "connecting") { const id = setTimeout(() => setPhase("active"), 900); return () => clearTimeout(id) }
    if (phase === "ended") { const id = setTimeout(() => { setPhase("ringing"); setVideo(false); setMuted(false); setSecs(0) }, 1600); return () => clearTimeout(id) }
    if (phase === "active") { const id = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(id) }
  }, [phase])

  // Voice waveform while talking.
  useEffect(() => {
    if (phase !== "active" || !bars.current) return
    const els = bars.current.children
    const tw = gsap.to(els, {
      scaleY: () => (muted ? 0.15 : 0.2 + Math.random()), duration: 0.18, ease: "sine.inOut",
      stagger: { each: 0.03, repeat: -1, yoyo: true, repeatRefresh: true },
    })
    return () => { tw.kill() }
  }, [phase, muted])

  useEffect(() => {
    if (card.current) gsap.fromTo(card.current.querySelectorAll(".swap"), { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: "power3.out" })
  }, [phase, video])

  const answer = (withVideo: boolean) => { setVideo(withVideo); setPhase("connecting") }
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
  const status = { ringing: "Video call · 2 hops away · encrypted", connecting: "Connecting through 2 phones…", active: `${time} · via mesh · no internet`, ended: "Call ended" }[phase]

  return (
    <div ref={card} className="reveal card relative flex min-h-[460px] flex-col items-center justify-center overflow-hidden rounded-[28px] p-8 lg:col-span-2">
      {phase === "active" && video ? (
        <>
          <div className="absolute inset-0"><LiveVideo /></div>
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/85" />
          <div className="swap absolute right-4 top-4 h-28 w-20 overflow-hidden rounded-2xl border border-white/25 shadow-xl">
            <LiveVideo mirror className="object-[30%_50%] brightness-75" />
          </div>
          <span className="swap absolute left-4 top-4 rounded-full bg-black/50 px-2.5 py-1 text-[11px] text-white/80 backdrop-blur"><span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#30d158] align-middle" />HD · end-to-end encrypted</span>
        </>
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.07),transparent_60%)]" />
      )}

      <div className={`relative flex flex-1 flex-col items-center ${phase === "active" && video ? "justify-end" : "justify-center"}`}>
        {!(phase === "active" && video) && (
          <div className="swap relative flex h-32 w-32 items-center justify-center">
            {(phase === "ringing" || phase === "connecting") && <>
              <span className="absolute inset-0 animate-ping rounded-full border border-white/25 [animation-duration:2s]" />
              <span className="absolute -inset-4 animate-ping rounded-full border border-white/10 [animation-delay:0.6s] [animation-duration:2s]" />
            </>}
            <div className={`flex h-24 w-24 items-center justify-center rounded-full text-[30px] font-semibold transition-colors duration-500 ${phase === "ended" ? "bg-white/10 text-white/50" : "bg-white text-black"}`}>Z</div>
          </div>
        )}
        <p className="swap relative mt-6 text-[24px] font-semibold [text-shadow:0_1px_12px_rgba(0,0,0,0.6)]">Zoya</p>
        <p className="swap relative mt-1 text-[14px] tabular-nums text-white/70 [text-shadow:0_1px_10px_rgba(0,0,0,0.9)]">{status}</p>
        {phase === "active" && (
          <div ref={bars} className="swap mt-5 flex h-8 items-center gap-[3px]">
            {Array.from({ length: 18 }, (_, i) => <span key={i} className="h-full w-[3px] origin-center scale-y-[0.2] rounded-full bg-white/80" />)}
          </div>
        )}
      </div>

      <div className="relative mt-8 flex h-16 items-center gap-4">
        {phase === "ringing" && <>
          <Btn label="Decline" className="bg-[#ff453a] text-white" onClick={() => setPhase("ended")}><LuPhoneOff className="h-5 w-5" /></Btn>
          <Btn label="Answer with video" className="bg-white/12 text-white" onClick={() => answer(true)}><LuVideo className="h-5 w-5" /></Btn>
          <Btn label="Answer" className="bg-[#30d158] text-black" pulse onClick={() => answer(false)}><LuPhone className="h-5 w-5" /></Btn>
        </>}
        {phase === "active" && <>
          <Btn label={muted ? "Unmute" : "Mute"} className={muted ? "bg-white text-black" : "bg-white/12 text-white"} onClick={() => setMuted(m => !m)}>
            {muted ? <LuMicOff className="h-5 w-5" /> : <LuMic className="h-5 w-5" />}
          </Btn>
          <Btn label={video ? "Camera off" : "Camera on"} className={video ? "bg-white text-black" : "bg-white/12 text-white"} onClick={() => setVideo(v => !v)}>
            {video ? <LuVideo className="h-5 w-5" /> : <LuVideoOff className="h-5 w-5" />}
          </Btn>
          <Btn label="End" className="bg-[#ff453a] text-white" onClick={() => setPhase("ended")}><LuPhoneOff className="h-5 w-5" /></Btn>
        </>}
        {phase === "connecting" && <span className="text-[13px] text-white/40">Ringing through the crowd…</span>}
      </div>
      {phase === "ringing" && <p className="relative mt-4 text-[12px] text-white/35">Tap to answer. It's a demo.</p>}
    </div>
  )
}

function Btn({ children, label, className, onClick, pulse }: { children: React.ReactNode; label: string; className: string; onClick: () => void; pulse?: boolean }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className={`swap relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full transition-transform duration-200 hover:scale-110 active:scale-95 ${className}`}>
      {pulse && <span className="absolute inset-0 animate-ping rounded-full bg-[#30d158]/40 [animation-duration:1.6s]" />}
      <span className="relative">{children}</span>
    </button>
  )
}
