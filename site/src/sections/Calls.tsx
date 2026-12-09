import { LuCheck, LuPhone, LuVideo } from "react-icons/lu"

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
        <div className="reveal card relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden rounded-[28px] p-8 lg:col-span-2">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.07),transparent_60%)]" />
          <div className="relative flex h-28 w-28 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full border border-white/20 [animation-duration:2.4s]" />
            <span className="absolute inset-3 rounded-full border border-white/10" />
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-[26px] font-semibold text-black">Z</div>
          </div>
          <p className="relative mt-6 text-[22px] font-semibold">Zoya</p>
          <p className="relative mt-1 text-[14px] text-white/45">Video call · 2 hops away · encrypted</p>
          <div className="relative mt-8 flex gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10"><LuVideo className="h-5 w-5" /></span>
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#30d158] text-black"><LuPhone className="h-5 w-5" /></span>
          </div>
        </div>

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
