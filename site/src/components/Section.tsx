import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function Section({ id, eyebrow, title, intro, children, className }: {
  id?: string; eyebrow: string; title: string; intro?: string; children: ReactNode; className?: string
}) {
  return (
    <section id={id} className={cn("relative mx-auto max-w-6xl scroll-mt-24 px-5 py-28", className)}>
      <div className="section-heading max-w-2xl">
        {eyebrow && <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">{eyebrow}</p>}
        <h2 className={`${eyebrow ? "mt-4" : ""} text-[40px] font-semibold leading-[1.03] sm:text-[60px]`}><span className="text-metal">{title}</span></h2>
        {intro && <p className="mt-4 text-[17px] leading-relaxed text-white/55">{intro}</p>}
      </div>
      <div className="section-content mt-10">{children}</div>
    </section>
  )
}
