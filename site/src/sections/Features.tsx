import type { ReactNode } from "react"
import { LuMessageCircle, LuMapPin, LuSiren, LuLock, LuMoon, LuRoute } from "react-icons/lu"
import SpotlightCard from "@/components/SpotlightCard"
import { IPhone, AndroidPhone } from "@/components/Devices"
import { asset } from "@/lib/site"
import { cn } from "@/lib/utils"

function Tile({ icon, title, body, className, children }: { icon: ReactNode; title: string; body: string; className?: string; children?: ReactNode }) {
  return (
    <SpotlightCard spotlightColor="rgba(255,255,255,0.10)" className={cn("reveal card relative overflow-hidden rounded-[24px] p-6", className)}>
      <div className="relative z-10">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/80">{icon}</div>
        <h3 className="mt-4 text-[19px] font-semibold">{title}</h3>
        <p className="mt-1.5 max-w-[19rem] text-[14px] leading-relaxed text-white/55">{body}</p>
      </div>
      {children}
    </SpotlightCard>
  )
}

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-20">
      <div className="section-heading max-w-3xl">
        <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">Everything works offline</p>
        <h2 className="mt-3 text-[36px] font-semibold leading-[1.03] sm:text-[52px]"><span className="text-metal">Built for the moment the bars disappear.</span></h2>
      </div>
      <div className="mt-10 grid gap-3 md:grid-cols-6">
        <Tile icon={<LuMessageCircle className="h-5 w-5" />} title="Chat that hops" className="h-[300px] md:col-span-4"
          body="Messages travel phone to phone, up to ten hops. Queued if no one is around, delivered the moment someone is.">
          <IPhone src={asset("shots/chat.webp")} alt="Chat" className="absolute -bottom-[150px] right-10 w-[170px] rotate-[4deg]" />
        </Tile>
        <Tile icon={<LuMapPin className="h-5 w-5" />} title="Live location" className="h-[300px] md:col-span-2"
          body="Your crew on a map, with distance and direction.">
          <AndroidPhone src={asset("shots/map.webp")} alt="Live map" className="absolute -bottom-[230px] left-1/2 w-[150px] -translate-x-1/2" />
        </Tile>
        <Tile icon={<LuSiren className="h-5 w-5" />} title="One-tap SOS" className="h-[300px] md:col-span-2"
          body="Your location reaches everyone nearby, even in their pocket.">
          <IPhone src={asset("shots/sos.webp")} alt="SOS" className="absolute -bottom-[230px] left-1/2 w-[150px] -translate-x-1/2" />
        </Tile>
        <Tile icon={<LuRoute className="h-5 w-5" />} title="iPhone and Android, one mesh" className="h-[300px] md:col-span-4"
          body="Both apps speak the same protocol. Mix any phones in one group.">
          <div className="relative z-10 mt-6 grid grid-cols-3 gap-3 text-center">
            {[["0", "bars needed"], ["10", "hops per message"], ["2", "platforms, one network"]].map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3 py-4">
                <div className="text-metal text-[34px] font-semibold leading-none">{n}</div>
                <div className="mt-2 text-[12px] text-white/45">{l}</div>
              </div>
            ))}
          </div>
        </Tile>
        <Tile icon={<LuLock className="h-5 w-5" />} title="Private by design" className="md:col-span-3"
          body="Encrypted with your group key, signed per phone. No accounts, no servers." />
        <Tile icon={<LuMoon className="h-5 w-5" />} title="Always on" className="md:col-span-3"
          body="Keeps relaying with the screen off, so your phone helps everyone around you." />
      </div>
    </section>
  )
}
