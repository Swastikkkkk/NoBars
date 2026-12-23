import { useRef, type ReactNode } from "react"
import { LuMessageCircle, LuMapPin, LuSiren, LuLock, LuMoon, LuRoute } from "react-icons/lu"
import SpotlightCard from "@/components/SpotlightCard"
import { IPhone } from "@/components/Devices"
import { LocationRadar } from "@/components/LocationRadar"
import { SosBeacon } from "@/components/SosBeacon"
import { CountUp } from "@/components/CountUp"
import { PlatformLink } from "@/components/PlatformLink"
import { useTilt } from "@/hooks/useTilt"
import { asset } from "@/lib/site"
import { cn } from "@/lib/utils"

function Tile({ icon, title, body, className, children, badge }: { icon: ReactNode; title: string; body: string; className?: string; children?: ReactNode; badge?: string }) {
  const tilt = useRef<HTMLDivElement>(null)
  useTilt(tilt, 4)
  return (
    <div ref={tilt} className={cn("reveal will-change-transform", className)}>
      <SpotlightCard spotlightColor="rgba(255,255,255,0.10)" className="card relative h-full overflow-hidden rounded-[24px] p-6">
        <div className="relative z-10">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/80">{icon}</div>
            {badge && <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/70">{badge}</span>}
          </div>
          <h3 className="mt-4 text-[19px] font-semibold">{title}</h3>
          <p className="mt-1.5 max-w-[19rem] text-[14px] leading-relaxed text-white/55">{body}</p>
        </div>
        {children}
      </SpotlightCard>
    </div>
  )
}

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-20">
      <div className="section-heading max-w-3xl">
        <h2 className="text-[36px] font-semibold leading-[1.03] text-balance sm:text-[52px]"><span className="text-metal">Built for the moment the bars disappear.</span></h2>
      </div>
      <div className="mt-10 grid gap-3 md:grid-cols-6">
        <Tile icon={<LuMessageCircle className="h-5 w-5" />} title="Chat that hops" className="h-[420px] md:col-span-4"
          body="Any NoBars phone nearby carries it, sealed. Up to ten hops. Sent with nobody around? It waits and delivers the moment a buddy shows up.">
          <IPhone src={asset("shots/chat.webp")} alt="Chat" className="absolute -bottom-[130px] right-6 w-[180px] rotate-[4deg] sm:right-10 sm:w-[200px]" />
        </Tile>
        <Tile icon={<LuMapPin className="h-5 w-5" />} title="Live location" badge="New in 1.6.2" className="h-[420px] md:col-span-2"
          body="Share your spot with the group, no SOS needed. See who's where, how far, which way.">
          <div className="absolute inset-x-4 bottom-3 top-[178px]"><LocationRadar /></div>
        </Tile>
        <Tile icon={<LuSiren className="h-5 w-5" />} title="One-tap SOS" className="h-[420px] md:col-span-2"
          body="Your location floods the whole group every few seconds, even with the screen locked.">
          <div className="absolute inset-x-0 bottom-0 top-[150px]"><SosBeacon /></div>
        </Tile>
        <Tile icon={<LuRoute className="h-5 w-5" />} title="iPhone and Android, one mesh" className="md:col-span-4 md:h-[420px]"
          body="Any phones, one group. Chat, location, SOS and calls work across both.">
          <PlatformLink />
          <div className="relative z-10 mt-8 grid grid-cols-3 gap-3 text-center">
            {([[0, "bars needed"], [10, "hops per message"], [2, "platforms, one network"]] as const).map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3 py-6">
                <CountUp to={n} className="text-metal block text-[44px] font-semibold leading-none tabular-nums" />
                <div className="mt-3 text-[12px] text-white/45">{l}</div>
              </div>
            ))}
          </div>
        </Tile>
        <Tile icon={<LuLock className="h-5 w-5" />} title="Private by design" className="md:col-span-3"
          body="Encrypted with your group code and signed by every phone. No accounts, no servers." />
        <Tile icon={<LuMoon className="h-5 w-5" />} title="Always on" className="md:col-span-3"
          body="Keeps relaying with the screen off, so your phone helps the crowd even in your pocket." />
      </div>
    </section>
  )
}
