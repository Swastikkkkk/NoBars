import { LuArrowRight } from "react-icons/lu"
import { REPO } from "@/lib/site"

export function Cta() {
  return (
    <section className="wrap py-24 md:py-36">
      <div className="reveal grid items-end gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h2 className="display !text-[clamp(2.75rem,5.6vw,5.5rem)]"><span className="block">Install it before</span><span className="block text-mute">you need it.</span></h2>
          <p className="lede mt-6 max-w-[34rem]">Festivals, treks, flights, blackouts. Get your group on it once, and it's there when the bars go.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href="#install" className="group inline-flex h-14 items-center gap-3 rounded-full bg-ink px-7 text-lg font-semibold text-bg transition hover:opacity-85">
            Get NoBars <LuArrowRight className="size-5 transition group-hover:translate-x-0.5" />
          </a>
          <a href={REPO} target="_blank" rel="noreferrer" className="inline-flex h-14 items-center rounded-full border border-mute px-7 text-lg font-medium transition hover:border-ink">Source code</a>
        </div>
      </div>
    </section>
  )
}
