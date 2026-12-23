import type { ReactNode } from "react"
import { LuMessageCircle, LuMapPin, LuSiren, LuLock, LuMoon, LuRoute } from "react-icons/lu"
import SpotlightCard from "@/components/SpotlightCard"
import { IPhone } from "@/components/Devices"
import { LocationRadar } from "@/components/LocationRadar"
import { SosBeacon } from "@/components/SosBeacon"
import { CountUp } from "@/components/CountUp"
import { PlatformLink } from "@/components/PlatformLink"
import { asset } from "@/lib/site"
import { cn } from "@/lib/utils"

function Tile({ icon, title, body, className, children, badge }: { icon: ReactNode; title: string; body: string; className?: string; children?: ReactNode; badge?: string }) {
  return (
    <div className={cn("reveal", className)}>
      <SpotlightCard spotlightColor="rgba(255,255,255,0.06)" className="card relative h-full overflow-hidden rounded-[28px] p-7">
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="text-mint">{icon}</div>
            {badge && <span className="flex items-center gap-1.5 text-[13px] font-medium text-dim"><i className="size-1.5 rounded-[2px] bg-mint-fill" />{badge}</span>}
          </div>
          <h3 className="mt-5 text-2xl font-semibold tracking-tight">{title}</h3>
          <p className="mt-2 max-w-[21rem] text-[16px] leading-relaxed text-dim">{body}</p>
        </div>
        {children}
      </SpotlightCard>
    </div>
  )
}

export function Features() {
  return (
    <section id="features" className="wrap scroll-mt-16 py-20 md:py-28">
      <div className="section-heading max-w-3xl">
        <h2 className="title">Built for the moment the bars disappear.</h2>
        <p className="lede mt-4 max-w-[36rem]">Everything works with Wi-Fi and mobile data off. Nothing goes to a server.</p>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-6">
        <Tile icon={<LuMessageCircle className="size-6" />} title="Chat that hops" className="h-[420px] md:col-span-4"
          body="Any NoBars phone nearby carries it, sealed. Up to ten hops. Sent with nobody around? It waits and delivers the moment a buddy shows up.">
          <IPhone src={asset("shots/chat.webp")} alt="Chat" className="absolute -bottom-[130px] right-6 w-[180px] rotate-[4deg] sm:right-10 sm:w-[200px]" />
        </Tile>
        <Tile icon={<LuMapPin className="size-6" />} title="Live location" badge="New in 1.6.2" className="h-[420px] md:col-span-2"
          body="Share your spot with the group, no SOS needed. See who's where, how far, which way.">
          <div className="absolute inset-x-4 bottom-3 top-[178px]"><LocationRadar /></div>
        </Tile>
        <Tile icon={<LuSiren className="size-6" />} title="One-tap SOS" className="h-[420px] md:col-span-2"
          body="Your location floods the whole group every few seconds, even with the screen locked.">
          <div className="absolute inset-x-0 bottom-0 top-[150px]"><SosBeacon /></div>
        </Tile>
        <Tile icon={<LuRoute className="size-6" />} title="iPhone and Android, one mesh" className="md:col-span-4 md:h-[420px]"
          body="Any phones, one group. Chat, location, SOS and calls work across both.">
          <PlatformLink />
          <div className="relative z-10 mt-8 grid grid-cols-3 gap-3 text-center">
            {([[0, "bars needed"], [10, "hops per message"], [2, "platforms, one network"]] as const).map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-line px-3 py-6">
                <CountUp to={n} className="block text-[44px] tracking-tight font-semibold leading-none tabular-nums" />
                <div className="mt-3 text-[13px] text-mute">{l}</div>
              </div>
            ))}
          </div>
        </Tile>
        <Tile icon={<LuLock className="size-6" />} title="Private by design" className="md:col-span-3"
          body="Encrypted with your group code and signed by every phone. No accounts, no servers." />
        <Tile icon={<LuMoon className="size-6" />} title="Always on" className="md:col-span-3"
          body="Keeps relaying with the screen off, so your phone helps the crowd even in your pocket." />
      </div>
    </section>
  )
}
