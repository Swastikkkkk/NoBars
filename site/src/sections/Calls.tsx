import { LuAudioLines, LuGauge, LuLockKeyhole, LuSmartphone } from "react-icons/lu"
import { CallDemo } from "@/components/CallDemo"

const facts = [
  { i: LuAudioLines, t: "Clear voice", d: "Opus audio, sent ahead of everything else." },
  { i: LuGauge, t: "Video that adapts", d: "Sharpens when the link is strong, holds when it's weak." },
  { i: LuSmartphone, t: "iPhone ↔ Android", d: "Any two phones in your group." },
  { i: LuLockKeyhole, t: "Encrypted", d: "Only your group's phones carry calls." },
]

export function Calls() {
  return (
    <section id="calls" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24">
      <div className="section-heading text-center md:text-left">
        <h2 className="text-[40px] font-semibold leading-[1.03] sm:text-[60px]"><span className="text-metal">Call with zero bars.</span></h2>
        <p className="mt-4 text-[18px] text-white/50">Voice and video, phone to phone.</p>
      </div>
      <div className="mt-12 grid items-center gap-12 md:grid-cols-[1fr_440px] md:gap-16">
        <div className="section-content order-2 grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 md:order-1">
          {facts.map(({ i: Icon, t, d }) => (
            <div key={t} className="bg-[#09090a] p-6">
              <Icon className="h-5 w-5 text-white/80" />
              <h3 className="mt-4 text-[17px] font-medium">{t}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-white/50">{d}</p>
            </div>
          ))}
        </div>
        <div className="order-1 md:order-2"><CallDemo /></div>
      </div>
    </section>
  )
}
