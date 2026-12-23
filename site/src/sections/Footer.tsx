import { LogoMark } from "@/components/Logo"
import { REPO } from "@/lib/site"

const links = [
  ["How it works", "#how"],
  ["Get it", "#install"],
  ["FAQ", "#faq"],
  ["GitHub", REPO],
] as const

export function Footer() {
  return (
    <footer className="day border-t border-line py-12 text-[16px] text-mute">
      <div className="wrap mb-10 flex flex-wrap items-center gap-x-10 gap-y-5">
        <a href="#top" className="flex items-center gap-3 text-xl font-semibold tracking-tight text-ink"><LogoMark className="size-9" /> NoBars</a>
        <ul className="flex flex-wrap gap-x-8 gap-y-3 text-lg font-medium text-ink md:ml-auto">
          {links.map(([label, href]) => (
            <li key={label}>
              <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})} className="hover:underline hover:underline-offset-4">{label}</a>
            </li>
          ))}
        </ul>
      </div>
      <div className="wrap flex flex-col gap-3 md:flex-row md:justify-between">
        <p>Built by Swastik Dutt. Free and open source.</p>
        <p>Works with Wi-Fi and mobile data off.</p>
      </div>
    </footer>
  )
}
