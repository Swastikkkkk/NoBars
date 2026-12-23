import { useState } from "react"
import type { IconType } from "react-icons"
import { LuMessageCircle, LuMapPin, LuSiren, LuLock, LuMoon, LuRoute } from "react-icons/lu"
import { IPhone } from "@/components/Devices"
import { asset } from "@/lib/site"
import { cn } from "@/lib/utils"

const rows: { icon: IconType; title: string; shot: string; body: string; meta?: string }[] = [
  { icon: LuMessageCircle, title: "Chat that hops", shot: "shots/chat.webp", body: "Any NoBars phone nearby carries it, sealed. Sent with nobody around? It waits and delivers the moment a friend shows up." },
  { icon: LuMapPin, title: "Live location", shot: "shots/map.webp", meta: "New", body: "Share your spot with the group. See who's where, how far and which way." },
  { icon: LuSiren, title: "One-tap SOS", shot: "shots/sos.webp", body: "Your location goes to the whole group every few seconds, even with the screen locked." },
  { icon: LuRoute, title: "iPhone and Android", shot: "shots/home.webp", body: "One group, any phones. Chat, location, SOS and calls work across both." },
  { icon: LuLock, title: "Private by design", shot: "shots/onboarding.webp", body: "Encrypted with your group code and signed by every phone. No accounts, no servers." },
  { icon: LuMoon, title: "Always on", shot: "shots/walkthrough.webp", body: "Keeps relaying with the screen off, so your phone helps the crowd from your pocket." },
]

const stats = [
  ["0", "bars needed"],
  ["10", "hops per message"],
  ["2", "platforms, one mesh"],
] as const

export function Features() {
  const [at, setAt] = useState(0)
  const hover = (i: number) => { if (window.matchMedia("(pointer: fine)").matches) setAt(i) }

  return (
    <section id="features" className="wrap scroll-mt-20 py-20 md:py-28">
      <h2 className="title">Built for the moment the bars go.</h2>
      <p className="lede mt-4 max-w-[40rem]">Everything works with Wi-Fi and mobile data off. Nothing goes to a server.</p>

      <div className="mt-12 grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div className="flex justify-center">
          <IPhone className="w-[min(300px,70vw)]">
            {rows.map((r, i) => (
              <img key={r.shot} src={asset(r.shot)} alt={i === at ? `NoBars: ${r.title}` : ""} aria-hidden={i !== at} loading="lazy" decoding="async"
                className={cn("absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-500", i === at ? "opacity-100" : "opacity-0")} />
            ))}
          </IPhone>
        </div>

        <ul className="border-b border-line">
          {rows.map((r, i) => {
            const on = i === at
            const Icon = r.icon
            return (
              <li key={r.title} className="border-t border-line">
                <button type="button" onClick={() => setAt(i)} onMouseEnter={() => hover(i)} aria-expanded={on}
                  className="group flex w-full items-center gap-4 py-4 text-left md:gap-5 md:py-5">
                  <Icon aria-hidden className={cn("size-7 shrink-0 transition-colors", on ? "text-mint" : "text-mute group-hover:text-ink")} />
                  <span className={cn("text-2xl font-semibold tracking-tight transition-colors md:text-3xl", on ? "text-ink" : "text-mute group-hover:text-ink")}>{r.title}</span>
                  {r.meta && <span className="ml-auto text-[15px] text-mute md:text-lg">{r.meta}</span>}
                </button>
                <div className={cn("grid transition-[grid-template-rows] duration-300", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} inert={!on}>
                  <p className="overflow-hidden text-lg leading-snug text-dim">
                    <span className="block max-w-[34rem] pb-6 pl-11 md:pl-12">{r.body}</span>
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <dl className="reveal mt-20 grid grid-cols-3 border-t border-line md:mt-28">
        {stats.map(([n, l], i) => (
          <div key={l} className={cn("flex flex-col-reverse justify-end pt-6 md:pt-8", i > 0 && "border-l border-line pl-4 md:pl-8")}>
            <dt className="mt-3 text-[14px] leading-snug text-mute md:text-lg">{l}</dt>
            <dd className="text-[clamp(2.75rem,7vw,5.5rem)] font-semibold leading-none tracking-[-0.045em] tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
