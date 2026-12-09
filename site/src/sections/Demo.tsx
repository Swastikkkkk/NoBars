import { useRef, useState } from "react"
import { LuVolume2, LuVolumeX } from "react-icons/lu"
import { Section } from "@/components/Section"
import { asset } from "@/lib/site"

const points = [
  ["Turn data off", "Airplane mode, then Wi-Fi and Bluetooth back on. No network needed."],
  ["Phones find each other", "Same group code, and your crew shows up in seconds."],
  ["Chat hops across the crowd", "Each phone passes messages on, up to 10 hops."],
  ["SOS and calls", "Live location to everyone, and calls that ring like a phone call."],
]

export function Demo() {
  const video = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)
  const toggle = () => {
    const v = video.current
    if (!v) return
    v.muted = !v.muted
    if (!v.muted) { v.currentTime = 0; void v.play() }
    setMuted(v.muted)
  }
  return (
    <Section id="demo" eyebrow="Watch" title="Zero bars. Still talking."
      intro="What NoBars does, start to finish. Tap for sound.">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div className="reveal relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[2rem] border border-line bg-black shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]">
          <video ref={video} className="block aspect-[9/16] w-full object-cover" src={asset("demo.mp4")} poster={asset("demo-poster.jpg")}
            autoPlay muted loop playsInline preload="metadata" aria-label="NoBars launch video" />
          <button type="button" onClick={toggle}
            className="absolute bottom-4 right-4 flex items-center gap-2 rounded-full bg-black/70 px-3.5 py-2 text-[13px] font-medium text-white backdrop-blur transition hover:bg-black/85">
            {muted ? <LuVolumeX className="h-4 w-4" /> : <LuVolume2 className="h-4 w-4" />}
            {muted ? "Sound on" : "Mute"}
          </button>
        </div>
        <ol className="grid gap-3">
          {points.map(([t, b], i) => (
            <li key={t} className="reveal flex gap-4 rounded-2xl border border-line bg-surface/70 p-5">
              <span className="font-mono text-[13px] text-white/35">0{i + 1}</span>
              <div>
                <div className="text-[16px] font-semibold tracking-tight">{t}</div>
                <div className="mt-1 text-[14px] leading-relaxed text-white/50">{b}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  )
}
