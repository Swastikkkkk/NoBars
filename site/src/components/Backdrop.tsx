import { useEffect, useRef } from "react"

/** A still night sky: faint stars drawn once (and again on resize). No animation loop, nothing colored. */
export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth, h = window.innerHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      ctx.scale(dpr, dpr)
      let seed = 7
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      const count = Math.round((w * h) / 9000)
      for (let i = 0; i < count; i++) {
        const r = rand() < 0.92 ? 0.5 + rand() * 0.4 : 0.9 + rand() * 0.5
        ctx.globalAlpha = 0.15 + rand() * 0.45
        ctx.fillStyle = "#fff"
        ctx.beginPath(); ctx.arc(rand() * w, rand() * h, r, 0, Math.PI * 2); ctx.fill()
      }
    }
    draw()
    let t = 0
    const onResize = () => { clearTimeout(t); t = window.setTimeout(draw, 200) }
    window.addEventListener("resize", onResize)
    return () => { window.removeEventListener("resize", onResize); clearTimeout(t) }
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-full w-full" />
}
