import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"

/** Counts from 0 to `to` with GSAP when it scrolls into view. */
export function CountUp({ to, className }: { to: number; className?: string }) {
  const el = useRef<HTMLSpanElement>(null)
  useGSAP(() => {
    if (!el.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    el.current.textContent = "0"
    const v = { n: 0 }
    gsap.to(v, {
      n: to, duration: 1.6, ease: "power3.out",
      scrollTrigger: { trigger: el.current, start: "top 90%", once: true },
      onUpdate: () => { if (el.current) el.current.textContent = String(Math.round(v.n)) },
    })
  }, [to])
  return <span ref={el} className={className}>{to}</span>
}
