import { useRef, useState } from "react"
import { LuPlay } from "react-icons/lu"
import { asset } from "@/lib/site"

/** The launch film. Nothing downloads until you press play. */
export function Film() {
  const v = useRef<HTMLVideoElement>(null)
  const [on, setOn] = useState(false)
  const play = () => { setOn(true); const el = v.current; if (el) { el.muted = false; el.play().catch(() => {}) } }
  return (
    <section id="film" className="wrap scroll-mt-16 pb-20 md:pb-28">
      <div className="reveal relative overflow-hidden rounded-[2rem] border border-line bg-panel p-2 md:p-3">
        <div className="relative aspect-[16/10] overflow-hidden rounded-[1.5rem] bg-black">
          <video ref={v} src={asset("film-wide.mp4")} poster={asset("film-wide-poster.jpg")} preload="none" playsInline controls={on} className="h-full w-full object-cover" />
          {!on && (
            <button type="button" onClick={play} aria-label="Play the film with sound" className="group absolute inset-0 flex items-end justify-between gap-4 bg-black/20 p-5 text-left md:p-8">
              <span className="text-xl font-semibold tracking-tight text-white md:text-3xl">The film. 44 seconds.</span>
              <span className="flex size-14 items-center justify-center rounded-full bg-white text-black transition group-hover:scale-105 md:size-16"><LuPlay className="ml-0.5 size-6" /></span>
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
