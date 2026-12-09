import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"

const TEXT = "Sixty thousand people. One tower. Nobody gets through. NoBars skips the tower entirely: every phone becomes part of the network, and your message walks phone to phone until it finds them."

/** Apple-style scroll reveal: words light up as you read down. */
export function Statement() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => {
    const words = gsap.utils.toArray<HTMLElement>(".st-word")
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { gsap.set(words, { opacity: 1 }); return }
    gsap.fromTo(words, { opacity: 0.14 }, {
      opacity: 1, stagger: 0.05, ease: "none",
      scrollTrigger: { trigger: root.current, start: "top 75%", end: "bottom 55%", scrub: 0.6 },
    })
  }, { scope: root })
  return (
    <section ref={root} className="mx-auto max-w-5xl px-5 py-32 sm:py-44">
      <p className="text-[32px] font-semibold leading-[1.18] tracking-[-0.03em] sm:text-[52px]">
        {TEXT.split(" ").map((w, i) => <span key={i} className="st-word">{w}{" "}</span>)}
      </p>
    </section>
  )
}
