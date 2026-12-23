import { useEffect, useState } from "react"
import { LogoMark } from "@/components/Logo"
import { REPO } from "@/lib/site"
import { cn } from "@/lib/utils"

const links = [["Try it", "try"], ["How it works", "how"], ["Features", "features"], ["Calls", "calls"], ["Get it", "install"]] as const

export function Nav() {
  const [top, setTop] = useState(true)
  const [day, setDay] = useState(false)
  const [here, setHere] = useState("")
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let raf = 0
    const read = () => {
      raf = 0
      setTop(scrollY < 24)
      const under = (sel: string) => [...document.querySelectorAll(sel)].some(e => { const r = e.getBoundingClientRect(); return r.top <= 32 && r.bottom > 32 })
      setDay(under("main > .day, footer.day, [data-day]") && !under("main > .day > .night"))
      const at = links.map(([, id]) => id).filter(id => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < innerHeight * 0.4).at(-1)
      setHere(at ?? "")
    }
    const on = () => { raf ||= requestAnimationFrame(read) }
    read()
    addEventListener("scroll", on, { passive: true })
    addEventListener("resize", on)
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", on); removeEventListener("resize", on) }
  }, [])
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = "" } }, [open])

  const light = day && !open
  return (
    <header className={cn("site-nav fixed inset-x-0 top-0 z-50 transition-[transform,background-color,color] duration-500", light ? "day" : "night", (!top || open) ? "bg-bg" : "bg-transparent", light && "!bg-bg")}>
      <div className="wrap flex h-16 items-center justify-between md:h-[4.5rem]">
        <a href="#top" onClick={() => setOpen(false)} className="flex items-center gap-3 text-xl font-semibold tracking-tight">
          <LogoMark className="size-8" /> NoBars
        </a>
        <nav className="hidden items-center gap-8 text-[16px] md:flex">
          {links.map(([name, id]) => (
            <a key={id} href={`#${id}`} className={cn("group flex items-center gap-2 transition-colors", here === id ? "text-ink" : "text-ink/75 hover:text-ink")}>
              <i className={cn("size-1.5 rounded-[2px] transition-all duration-300", here === id ? "bg-mint-fill" : "scale-0 bg-ink group-hover:scale-100")} />{name}
            </a>
          ))}
          <a href={REPO} target="_blank" rel="noreferrer" className="link">GitHub</a>
        </nav>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="h-11 px-1 text-lg font-medium md:hidden">{open ? "Close" : "Menu"}</button>
      </div>
      {open && (
        <nav className="wrap flex h-[calc(100svh-4rem)] flex-col justify-center gap-5 pb-16 md:hidden">
          {[...links.map(([n, id]) => [n, `#${id}`] as const), ["GitHub", REPO] as const].map(([n, href]) => (
            <a key={n} href={href} onClick={() => setOpen(false)} className="text-5xl font-semibold tracking-tight">{n}</a>
          ))}
        </nav>
      )}
    </header>
  )
}
