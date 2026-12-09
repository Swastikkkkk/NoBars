import { LuMessageCircle, LuMapPin, LuTriangleAlert, LuPhoneCall, LuLock, LuMoon } from "react-icons/lu"
import { Phone } from "@/components/Phone"
import SpotlightCard from "@/components/SpotlightCard"
import { asset } from "@/lib/site"

const card = "reveal relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0c0b12]"
const Title = ({ icon: I, t, b }: { icon: React.ComponentType<{ className?: string }>; t: string; b: string }) => (
  <div className="relative z-10 p-7">
    <I className="h-5 w-5 text-white/70" />
    <div className="mt-4 text-[22px] font-semibold tracking-tight">{t}</div>
    <div className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-white/50">{b}</div>
  </div>
)

export function Bento() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
      <p className="reveal text-center text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">Everything works offline</p>
      <h2 className="reveal mx-auto mt-4 max-w-3xl text-center text-[40px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[64px]">Built for the moment the bars disappear.</h2>
      <div className="mt-16 grid gap-4 md:grid-cols-6">
        <SpotlightCard className={`${card} md:col-span-4 !p-0`} spotlightColor="rgba(255,255,255,0.07)">
          <div className="grid h-full md:grid-cols-[0.9fr_1.1fr]">
            <Title icon={LuMessageCircle} t="Chat that hops" b="Messages travel phone to phone, up to 10 hops, until they reach your group. Delivered, even with zero bars." />
            <div className="relative flex h-[340px] items-start justify-center gap-5 overflow-hidden pt-8 md:h-[420px]">
              <Phone src={asset("shots/chat.webp")} alt="Group chat" className="w-[200px] shrink-0 rotate-[-5deg]" />
              <Phone src={asset("shots/home.webp")} alt="Crew nearby" className="hidden w-[200px] shrink-0 translate-y-14 rotate-[5deg] sm:block" />
            </div>
          </div>
        </SpotlightCard>
        <SpotlightCard className={`${card} md:col-span-2 !p-0`} spotlightColor="rgba(255,255,255,0.07)">
          <Title icon={LuMapPin} t="Live location" b="See your crew on a map and walk straight to each other." />
          <div className="h-[220px] overflow-hidden px-10"><img src={asset("shots/map.webp")} alt="" className="w-full rounded-t-[24px] border border-white/10" /></div>
        </SpotlightCard>
        <SpotlightCard className={`${card} md:col-span-2 !p-0`} spotlightColor="rgba(255,255,255,0.07)">
          <Title icon={LuTriangleAlert} t="One-tap SOS" b="Your location goes to everyone nearby, every few seconds." />
          <div className="h-[200px] overflow-hidden px-10"><img src={asset("shots/sos.webp")} alt="" className="w-full rounded-t-[24px] border border-white/10" /></div>
        </SpotlightCard>
        <div className={`${card} grid md:col-span-4 sm:grid-cols-3`}>
          {[[LuPhoneCall, "Calls", "Voice between any phones. Video between iPhones in range."], [LuLock, "Private", "Every packet encrypted and signed. Your group code never leaves the phone."], [LuMoon, "Always on", "Keeps relaying in your pocket with the screen off."]].map(([I, t, b], k) => (
            <div key={t as string} className={k ? "border-t border-white/[0.06] sm:border-l sm:border-t-0" : ""}>
              <Title icon={I as React.ComponentType<{ className?: string }>} t={t as string} b={b as string} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
