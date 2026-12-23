import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { FaApple, FaGithub } from "react-icons/fa"
import { SiAndroid } from "react-icons/si"
import { LuArrowRight } from "react-icons/lu"
import { Crowd } from "@/components/Crowd"
import { useLatestVersion } from "@/hooks/useLatestVersion"
import { btn } from "@/lib/ui"
import { REPO } from "@/lib/site"

const LINE = ["No", "signal.", "Still", "connected."]

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const version = useLatestVersion()
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .from(".hero-word", { yPercent: 40, opacity: 0, duration: 0.9, stagger: 0.07 })
      .from(".hero-fade", { y: 16, opacity: 0, duration: 0.8, stagger: 0.08 }, "-=0.55")
  }, { scope: root })

  return (
    <section ref={root} id="top" className="relative flex min-h-svh flex-col overflow-hidden pb-[36svh] pt-28 md:pb-[26svh] md:pt-[16svh]">
      <Crowd />
      <div className="wrap relative">
        <a data-clear href="#features" className="hero-fade group mb-7 flex w-fit items-center gap-2.5 text-[15px] text-dim transition-colors hover:text-ink">
          <i className="size-1.5 rounded-[2px] bg-mint-fill" />
          <span><b className="font-semibold text-ink">{version ?? "New"}</b> · Live location on iPhone and Android</span>
          <LuArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </a>
        <h1 data-clear className="display w-fit max-w-[11ch] pb-[0.1em] md:max-w-[14ch]">
          {[LINE.slice(0, 2), LINE.slice(2)].map((line, l) => (
            <span key={l} className={`block ${l ? "text-mute" : ""}`}>
              {line.map((w, i) => <span key={w}>{i > 0 && " "}<span className="hero-word inline-block">{w}</span></span>)}
            </span>
          ))}
        </h1>
        <div data-clear className="mt-5 w-fit">
          <p className="hero-fade max-w-[30rem] text-xl leading-snug md:text-[1.6rem]">
            Chat, live location, SOS and calls between phones. No internet, no towers.
          </p>
          <div className="hero-fade mt-8 flex flex-wrap gap-3">
            <a href="#install" className={btn("primary", "lg", "group")}>Get NoBars <LuArrowRight className="transition group-hover:translate-x-0.5" /></a>
            <a href="#try" className={btn("outline", "lg")}>Try it here</a>
          </div>
          <ul className="hero-fade mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[16px] font-medium md:gap-x-7 md:text-lg">
            <li className="flex items-center gap-2"><FaApple className="size-6" /> iPhone</li>
            <li className="flex items-center gap-2"><SiAndroid className="size-6 text-[#3ddc84]" /> Android</li>
            <li><a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:underline hover:underline-offset-4"><FaGithub className="size-6" /> Open source</a></li>
          </ul>
        </div>
      </div>
    </section>
  )
}
