import { LuArrowRight, LuArrowUpRight } from "react-icons/lu"
import { REPO, INSTALL_DOC } from "@/lib/site"
import { btn } from "@/lib/ui"

const links = [
  ["Releases", `${REPO}/releases`],
  ["Install guide", INSTALL_DOC],
  ["Report a bug", `${REPO}/issues`],
] as const

export function Cta() {
  return (
    <section className="wrap py-24 md:py-36">
      <div className="reveal">
        <h2 className="display"><span className="block">Install it before</span><span className="block text-mute">you need it.</span></h2>
        <p className="lede mt-6 max-w-[36rem]">Festivals, treks, flights, blackouts. Get your group on it once, and it's there when the bars go.</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <a href="#install" className={btn("primary", "lg", "group")}>Get NoBars <LuArrowRight className="transition-transform group-hover:translate-x-0.5" /></a>
          <a href={REPO} target="_blank" rel="noreferrer" className={btn("outline", "lg")}>Source code</a>
        </div>
      </div>
      <ul className="mt-20 grid border-y border-line sm:grid-cols-3">
        {links.map(([label, href], i) => (
          <li key={label} className={i > 0 ? "border-t border-line sm:border-l sm:border-t-0" : ""}>
            <a href={href} target="_blank" rel="noreferrer" className={`group flex items-center justify-between gap-4 py-5 text-lg font-medium text-dim transition-colors hover:text-ink ${i > 0 ? "sm:px-6" : "sm:pr-6"}`}>
              {label} <LuArrowUpRight aria-hidden className="size-5 text-mute transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
