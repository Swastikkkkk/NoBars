import { useRef } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useGSAP } from "@gsap/react"
import { Nav } from "@/sections/Nav"
import { Hero } from "@/sections/Hero"
import { TryIt } from "@/sections/TryIt"
import { Film } from "@/sections/Film"
import { Signal } from "@/sections/Signal"
import { Hops } from "@/sections/Hops"
import { Features } from "@/sections/Features"
import { Calls } from "@/sections/Calls"
import { OnePrompt } from "@/sections/OnePrompt"
import { Faq } from "@/sections/Faq"
import { Cta } from "@/sections/Cta"
import { Footer } from "@/sections/Footer"

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    gsap.utils.toArray<HTMLElement>(".reveal").forEach(el => {
      gsap.from(el, { y: 24, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } })
    })
  }, { scope: root })

  return (
    <div ref={root} className="relative min-h-screen overflow-x-clip">
      <Nav />
      <main>
        <Hero />
        <TryIt />
        <Film />
        <Signal />
        <div className="day">
          <Hops />
          <Features />
          <section className="night bg-bg"><Calls /></section>
          <OnePrompt />
          <Faq />
          <Cta />
        </div>
      </main>
      <Footer />
    </div>
  )
}
