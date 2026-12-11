import { LuArrowRight } from "react-icons/lu"
import { Spotlight } from "@/components/ui/spotlight-new"

export function Cta() {
  return (
    <section className="relative mx-auto max-w-6xl px-5 py-10">
      <div className="reveal relative overflow-hidden rounded-[32px] border border-white/10 bg-[#070708] px-6 py-24 text-center">
        <div className="pointer-events-none absolute inset-0 opacity-60"><Spotlight /></div>
        <h2 className="relative text-[40px] font-semibold leading-[1.03] sm:text-[64px]">
          <span className="text-metal">Install it before</span><br /><span className="text-white/35">you need it.</span>
        </h2>
        <p className="relative mx-auto mt-5 max-w-md text-[17px] text-white/50">Festivals, treks, flights, blackouts. Get your group on it once.</p>
        <a href="#install" className="group relative mt-9 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[15px] font-medium text-black transition-colors hover:bg-white/90">
          Get NoBars <LuArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </a>
      </div>
    </section>
  )
}
