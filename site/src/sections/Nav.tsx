import { LogoMark } from "@/components/Logo"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import gsap from "gsap"
import { LuGithub, LuMenu, LuX } from "react-icons/lu"
import { REPO } from "@/lib/site"
import { cn } from "@/lib/utils"

const links = [["How it works", "#how"], ["Features", "#features"], ["Calls", "#calls"], ["Install", "#install"], ["FAQ", "#faq"]] as const

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const pill = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12)
    on(); window.addEventListener("scroll", on, { passive: true })
    // The section under the middle of the screen lights up its link.
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setActive("#" + e.target.id) })
    }, { rootMargin: "-45% 0px -50% 0px" })
    links.forEach(([, h]) => { const el = document.querySelector(h); if (el) io.observe(el) })
    const top = document.querySelector("#top"); if (top) io.observe(top)
    return () => { window.removeEventListener("scroll", on); io.disconnect() }
  }, [])

  // Slide the highlight under the active link.
  useLayoutEffect(() => {
    const link = bar.current?.querySelector<HTMLAnchorElement>(`a[href="${active}"]`)
    if (!pill.current) return
    if (!link) { gsap.to(pill.current, { opacity: 0, duration: 0.25 }); return }
    gsap.to(pill.current, { x: link.offsetLeft, width: link.offsetWidth, opacity: 1, duration: 0.45, ease: "power3.out" })
  }, [active])

  useLayoutEffect(() => {
    if (!sheet.current) return
    if (open) gsap.fromTo(sheet.current, { y: -12, opacity: 0, display: "block" }, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out" })
    else gsap.to(sheet.current, { y: -8, opacity: 0, duration: 0.2, ease: "power2.in", display: "none" })
  }, [open])

  return (
    <header className="fixed inset-x-0 top-3 z-50 px-3">
      <nav className={cn("mx-auto flex max-w-5xl items-center justify-between rounded-full border px-3 py-2 transition-[background-color,border-color,backdrop-filter] duration-300 sm:px-4",
        scrolled || open ? "border-white/10 bg-black/70 backdrop-blur-xl" : "border-transparent bg-transparent")}>
        <a href="#top" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <LogoMark className="h-8 w-8" />
          <span className="text-[15px] font-semibold tracking-[-0.01em]">NoBars</span>
        </a>
        <div ref={bar} className="relative hidden items-center gap-1 md:flex">
          <span ref={pill} aria-hidden className="absolute left-0 top-0 h-full rounded-full bg-white/[0.08] opacity-0" />
          {links.map(([l, h]) => (
            <a key={h} href={h} aria-current={active === h ? "true" : undefined}
              className={cn("relative rounded-full px-3 py-1.5 text-[14px] transition-colors", active === h ? "text-white" : "text-white/60 hover:text-white")}>{l}</a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <a href={REPO} target="_blank" rel="noreferrer"
            className="flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[14px] font-medium text-black transition hover:bg-white/85">
            <LuGithub className="h-4 w-4" /> GitHub
          </a>
          <button type="button" onClick={() => setOpen(o => !o)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/80 md:hidden">
            {open ? <LuX className="h-4 w-4" /> : <LuMenu className="h-4 w-4" />}
          </button>
        </div>
      </nav>
      <div ref={sheet} style={{ display: "none" }} className="mx-auto mt-2 max-w-5xl rounded-3xl border border-white/10 bg-black/85 p-2 backdrop-blur-xl md:hidden">
        {links.map(([l, h]) => (
          <a key={h} href={h} onClick={() => setOpen(false)}
            className={cn("block rounded-2xl px-4 py-3 text-[16px]", active === h ? "bg-white/[0.08] text-white" : "text-white/70")}>{l}</a>
        ))}
      </div>
    </header>
  )
}
