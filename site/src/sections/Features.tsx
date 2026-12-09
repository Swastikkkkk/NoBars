import type { ReactNode } from "react"
import { LuMessageCircle, LuMapPin, LuSiren, LuLock, LuMoon, LuRoute } from "react-icons/lu"
import SpotlightCard from "@/components/SpotlightCard"
import { Phone } from "@/components/Phone"
import { asset } from "@/lib/site"
import { cn } from "@/lib/utils"

function Tile({ icon, title, body, className, children }: { icon: ReactNode; title: string; body: string; className?: string; children?: ReactNode }) {
  return (
    <SpotlightCard spotlightColor="rgba(255,255,255,0.10)" className={cn("reveal card relative overflow-hidden rounded-[28px] p-7", className)}>
      <div className="relative z-10">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/80">{icon}</div>
        <h3 className="mt-5 text-[22px] font-semibold">{title}</h3>
        <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-white/55">{body}</p>
      </div>
      {children}
    </SpotlightCard>
  )
}

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-28">
      <div className="section-heading max-w-3xl">
        <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">Everything works offline</p>
        <h2 className="mt-4 text-[40px] font-semibold leading-[1.03] sm:text-[64px]"><span className="text-metal">Built for the moment the bars disappear.</span></h2>
      </div>
      <div className="mt-14 grid gap-4 md:grid-cols-6">
        <Tile icon={<LuMessageCircle className="h-5 w-5" />} title="Chat that hops" className="min-h-[520px] md:col-span-4"
          body="Messages travel phone to phone, up to ten hops, until they reach your group. Queued if no one is around, delivered the moment someone is.">
          <Phone src={asset("shots/chat.webp")} alt="Chat" className="absolute -bottom-24 right-10 w-[230px] rotate-[4deg]" />
        </Tile>
        <Tile icon={<LuMapPin className="h-5 w-5" />} title="Live location" className="min-h-[520px] md:col-span-2"
          body="See your crew on a map, with distance and direction, and walk straight to each other.">
          <Phone src={asset("shots/map.webp")} alt="Live map" className="absolute -bottom-60 left-1/2 w-[200px] -translate-x-1/2" />
        </Tile>
        <Tile icon={<LuSiren className="h-5 w-5" />} title="One-tap SOS" className="min-h-[520px] md:col-span-2"
          body="Your location goes to everyone nearby every few seconds, and their phones alert even in the background.">
          <Phone src={asset("shots/sos.webp")} alt="SOS" className="absolute -bottom-60 left-1/2 w-[200px] -translate-x-1/2" />
        </Tile>
        <Tile icon={<LuRoute className="h-5 w-5" />} title="iPhone and Android, one mesh" className="md:col-span-4"
          body="Both apps speak the same protocol, tested byte for byte against each other. Mix any phones in one group.">
          <div className="relative z-10 mt-8 grid grid-cols-3 gap-3 text-center">
            {[["0", "bars needed"], ["10", "hops per message"], ["2", "platforms, one network"]].map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3 py-5">
                <div className="text-metal text-[40px] font-semibold leading-none">{n}</div>
                <div className="mt-2 text-[12px] text-white/45">{l}</div>
              </div>
            ))}
          </div>
        </Tile>
        <Tile icon={<LuLock className="h-5 w-5" />} title="Private by design" className="md:col-span-3"
          body="Every packet is encrypted with your group key and signed per phone. The group code never leaves your phone. No accounts, no servers." />
        <Tile icon={<LuMoon className="h-5 w-5" />} title="Always on" className="md:col-span-3"
          body="Keeps relaying in your pocket with the screen off, so your phone helps the people around you too." />
      </div>
    </section>
  )
}
