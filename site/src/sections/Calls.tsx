import { LuAudioLines, LuGauge, LuLockKeyhole, LuSmartphone } from "react-icons/lu"
import { CallDemo } from "@/components/CallDemo"

const facts = [
  { i: LuAudioLines, t: "Clear voice", d: "Opus audio, sent ahead of everything else." },
  { i: LuGauge, t: "Video that adapts", d: "Sharpens when the link is strong, holds when it's weak." },
  { i: LuSmartphone, t: "iPhone to Android", d: "Any two phones in your group." },
  { i: LuLockKeyhole, t: "Encrypted", d: "Only your group's phones carry calls." },
]

export function Calls() {
  return (
    <section id="calls" className="wrap scroll-mt-16 py-20 md:py-28">
      <div className="grid items-center gap-14 md:grid-cols-[minmax(0,1fr)_420px] md:gap-20">
        <div>
          <h2 className="title section-heading">Call with zero bars.</h2>
          <p className="lede mt-4 max-w-[34rem]">Voice and video, phone to phone, through the crowd. Press answer on the phone to try it.</p>
          <ul className="section-content mt-12 grid border-t border-line sm:grid-cols-2">
            {facts.map(({ i: Icon, t, d }) => (
              <li key={t} className="flex gap-4 border-b border-line py-6 sm:pr-8">
                <Icon className="mt-1 size-6 shrink-0 text-mint" />
                <div>
                  <h3 className="text-xl font-semibold tracking-tight">{t}</h3>
                  <p className="mt-1 text-[16px] leading-relaxed text-dim">{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="night"><CallDemo /></div>
      </div>
    </section>
  )
}
