import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function Section({ id, title, intro, children, className }: {
  id?: string; eyebrow?: string; title: string; intro?: string; children: ReactNode; className?: string
}) {
  return (
    <section id={id} className={cn("wrap relative scroll-mt-20 py-20 md:py-28", className)}>
      <div className="section-heading max-w-3xl">
        <h2 className="title">{title}</h2>
        {intro && <p className="lede mt-4">{intro}</p>}
      </div>
      <div className="section-content mt-12">{children}</div>
    </section>
  )
}
