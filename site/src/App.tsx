import { useRef } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useGSAP } from "@gsap/react"
import Lenis from "lenis"
import "lenis/dist/lenis.css"
import { useEffect } from "react"
import { OnePrompt } from "@/sections/OnePrompt"
import { Calls } from "@/sections/Calls"
import { Film } from "@/sections/Film"
import { Hops } from "@/sections/Hops"
import { Features } from "@/sections/Features"
import { Nav } from "@/sections/Nav"
import { Hero } from "@/sections/Hero"
import { Faq } from "@/sections/Faq"
import { Footer } from "@/sections/Footer"
import { Cta } from "@/sections/Cta"
import { Backdrop } from "@/components/Backdrop"

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  // Buttery scrolling: Lenis drives the scroll, GSAP's ticker drives Lenis, ScrollTrigger follows it.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // A light touch: scroll follows the wheel closely instead of trailing behind it.
    const lenis = new Lenis({ lerp: 0.16, smoothWheel: true })
    lenis.on("scroll", ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    // In-page links glide instead of jumping.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a[href^='#']") as HTMLAnchorElement | null
      if (!a) return
      const el = document.querySelector(a.getAttribute("href")!)
      if (el) { e.preventDefault(); lenis.scrollTo(el as HTMLElement, { offset: -20, duration: 1.4 }) }
    }
    document.addEventListener("click", onClick)
    return () => { gsap.ticker.remove(tick); lenis.destroy(); document.removeEventListener("click", onClick) }
  }, [])
  useGSAP(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduceMotion) return

    gsap.utils.toArray<HTMLElement>(".reveal").forEach(el => {
      gsap.fromTo(el,
        { y: 40, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } },
      )
    })

    gsap.utils.toArray<HTMLElement>(".section-heading").forEach(heading => {
      gsap.fromTo(heading,
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: heading, start: "top 84%", once: true } },
      )
    })

    gsap.utils.toArray<HTMLElement>(".section-content").forEach(content => {
      gsap.fromTo(content,
        { y: 18 },
        { y: 0, ease: "none", scrollTrigger: { trigger: content, start: "top bottom", end: "top 40%", scrub: true } },
      )
    })
  }, { scope: root })

  return (
    <div ref={root} className="relative min-h-screen overflow-x-hidden">
      <Backdrop />
      <div className="relative z-10">
        <Nav />
        <main>
          <Hero />
          <Film />
          <Hops />
          <Features />
          <div className="day">
            <Calls />
            <OnePrompt />
            <Faq />
          </div>
          <Cta />
        </main>
        <Footer />
      </div>
    </div>
  )
}
