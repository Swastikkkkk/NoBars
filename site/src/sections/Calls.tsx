import { LuCheck } from "react-icons/lu"
import { CallDemo } from "@/components/CallDemo"

export function Calls() {
  return (
    <section id="calls" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24">
      <div className="section-heading text-center">
        <h2 className="text-[40px] font-semibold leading-[1.03] sm:text-[60px]"><span className="text-metal">Call with zero bars.</span></h2>
        <p className="mt-4 text-[18px] text-white/50">Voice and video, iPhone or Android, phone to phone through your group.</p>
      </div>
      <div className="mx-auto mt-12 grid max-w-[460px]">
        <CallDemo />
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {["iPhone ↔ Android", "Through your group", "End-to-end encrypted", "Works locked"].map(t => (
          <span key={t} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-[13px] text-white/65"><LuCheck className="h-3.5 w-3.5 text-white" />{t}</span>
        ))}
      </div>
    </section>
  )
}
