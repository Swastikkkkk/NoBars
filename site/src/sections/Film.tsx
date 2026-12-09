import { useRef, useState } from "react"
import { LuVolume2, LuVolumeX } from "react-icons/lu"
import { asset } from "@/lib/site"

const beats = [
  ["Sixty thousand people. One tower.", "Messages fail, calls drop, and your friend is somewhere out there."],
  ["Every phone talks to the next.", "Bluetooth and Wi-Fi link the crowd into one network, no tower involved."],
  ["Your message finds its way.", "It hops phone to phone until it reaches her. Then you call, and walk straight to each other."],
]

export function Film() {
  const v = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)
  const toggle = () => { const el = v.current; if (!el) return; el.muted = !el.muted; if (!el.muted) { el.currentTime = 0; void el.play() } setMuted(el.muted) }
  return (
    <section id="film" className="mx-auto max-w-6xl px-5 py-28 sm:px-8 sm:py-36">
      <div className="grid items-center gap-14 lg:grid-cols-[1fr_minmax(0,400px)]">
        <div>
          <p className="reveal text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">The film</p>
          <h2 className="reveal mt-4 text-[44px] font-semibold leading-[1] tracking-[-0.04em] sm:text-[72px]">The crowd is<br /><span className="text-white/40">the network.</span></h2>
          <div className="mt-12 space-y-8">
            {beats.map(([t, b], i) => (
              <div key={t} className="reveal flex gap-5">
                <span className="mt-1 font-mono text-[13px] text-white/30">0{i + 1}</span>
                <div><div className="text-[20px] font-semibold tracking-tight">{t}</div><div className="mt-1.5 max-w-md text-[16px] leading-relaxed text-white/50">{b}</div></div>
              </div>
            ))}
          </div>
        </div>
        <div className="reveal relative mx-auto w-full max-w-[400px]">
          <div className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(155,123,255,0.18),transparent)]" />
          <div className="overflow-hidden rounded-[2.4rem] border border-white/10 bg-black shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)]">
            <video ref={v} className="block aspect-[9/16] w-full object-cover" src={asset("demo.mp4")} poster={asset("demo-poster.jpg")} autoPlay muted loop playsInline preload="metadata" />
          </div>
          <button type="button" onClick={toggle} className="absolute bottom-5 right-5 flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-[13px] font-semibold text-black backdrop-blur transition hover:bg-white">
            {muted ? <LuVolumeX className="h-4 w-4" /> : <LuVolume2 className="h-4 w-4" />}{muted ? "Sound on" : "Mute"}
          </button>
        </div>
      </div>
    </section>
  )
}
