import { LuCheck } from "react-icons/lu"
import { CallDemo } from "@/components/CallDemo"

const rows: [string, string, string][] = [
  ["Rings, accept, decline, missed", "✓", "✓"],
  ["Voice calls", "✓", "✓"],
  ["Video calls", "Full video on Wi-Fi", "Over Bluetooth"],
  ["Through other phones", "✓", "✓"],
  ["Screen locked", "✓", "✓"],
  ["Wi-Fi drops mid-call", "Moves to the mesh", "✓"],
]

export function Calls() {
  return (
    <section id="calls" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-28">
      <div className="section-heading grid items-end gap-10 md:grid-cols-2">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">Calls</p>
          <h2 className="mt-4 text-[40px] font-semibold leading-[1.03] sm:text-[64px]"><span className="text-metal">Call your crew with zero bars.</span></h2>
        </div>
        <p className="text-[17px] leading-relaxed text-white/55">
          Voice and video between any two phones, iPhone or Android. Two iPhones in range get full video over direct Wi-Fi. Everywhere else, voice and a live picture hop phone to phone over Bluetooth, with voice always first.
        </p>
      </div>

      <div className="mt-14 grid gap-4 lg:grid-cols-5">
        <CallDemo />

        <div className="reveal card overflow-hidden rounded-[28px] lg:col-span-3">
          <div className="grid grid-cols-[1.4fr_1fr_1fr] border-b border-white/[0.07] px-6 py-4 text-[13px] text-white/45">
            <span />
            <span>iPhone + iPhone</span>
            <span>With Android</span>
          </div>
          {rows.map(([f, a, b]) => (
            <div key={f} className="grid grid-cols-[1.4fr_1fr_1fr] items-center border-b border-white/[0.05] px-6 py-4 text-[15px] last:border-0">
              <span className="text-white/80">{f}</span>
              {[a, b].map((v, i) => <span key={i} className="text-white/60">{v === "✓" ? <LuCheck className="h-4 w-4 text-white" /> : v}</span>)}
            </div>
          ))}
          <p className="px-6 pb-6 pt-2 text-[13px] leading-relaxed text-white/35">
            Over Bluetooth, video is a small live picture at about 2 frames a second. Each extra hop adds a little delay.
          </p>
        </div>
      </div>
    </section>
  )
}
