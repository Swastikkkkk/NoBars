import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

type Phone = { x: number; y: number; level: number; goal: number; mint: number }

/**
 * A crowd of phones at night, drawn under and beside whatever is marked data-clear, never behind it.
 * Screens wake by themselves, follow the cursor, and every few seconds a message hops across the crowd.
 * Redraws only when something changed, at most ~30 times a second, and stops off screen.
 */
export function Crowd({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext("2d")!
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let w = 0, h = 0, dpr = 1, u = 30, raf = 0, last = 0, visible = true, moved = false, rise = still ? 1 : 0, born = 0
    let phones: Phone[] = [], cols: number[][] = []
    let path: number[] = [], hop = 0, hopT = 0, nextHop = 0
    const mouse = { x: -9999, y: -9999 }
    let seed = 11
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

    const build = () => {
      const R = canvas.getBoundingClientRect()
      dpr = Math.min(1.5, window.devicePixelRatio || 1)
      w = R.width; h = R.height
      canvas.width = w * dpr; canvas.height = h * dpr
      u = w < 700 ? 22 : 28
      const clear = [...(canvas.parentElement?.querySelectorAll("[data-clear]") ?? [])].map(e => { const r = e.getBoundingClientRect(); return { l: r.left - R.left - u, r: r.right - R.left + u, b: r.bottom - R.top + u * 0.8 } })
      seed = 11; phones = []; cols = []
      const n = Math.ceil(w / u) + 1
      // A rolling skyline of heads: taller toward the sides, lower under the words.
      for (let c = 0; c < n; c++) {
        const x = c * u - u * 0.3
        const under = clear.filter(k => k.r > x && k.l < x + u)
        const floor = under.length ? Math.max(...under.map(k => k.b)) : h * 0.18
        const wave = 0.5 + 0.5 * Math.sin(c * 0.33) * Math.cos(c * 0.11)
        const top = Math.max(floor, h * (under.length ? 0.72 : 0.42 + (1 - wave) * 0.3) + rnd() * u * 2)
        const col: number[] = []
        for (let y = h - u * 0.9; y > top; y -= u * 1.15) {
          if (rnd() < 0.12) continue
          col.push(phones.length)
          phones.push({ x: x + (rnd() - 0.5) * u * 0.25, y: y + (rnd() - 0.5) * u * 0.2, level: 0, goal: rnd() < 0.16 ? 0.35 + rnd() * 0.5 : 0, mint: 0 })
        }
        cols.push(col)
      }
      if (still) for (const p of phones) p.level = p.goal
      path = []
      draw()
    }

    const pw = () => u * 0.46, ph = () => u * 0.82
    const centre = (p: Phone) => [p.x + pw() / 2, p.y + ph() / 2] as const

    const makePath = () => {
      const out: number[] = []
      let c = Math.floor(rnd() * 3)
      while (c < cols.length) {
        const col = cols[c]
        if (col.length) out.push(col[Math.floor(rnd() * Math.min(col.length, 5))])
        c += 2 + Math.floor(rnd() * 3)
        if (out.length > 9) break
      }
      return out.length > 3 ? out : []
    }

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const e = 1 - Math.pow(1 - rise, 3)
      const drop = (1 - e) * u * 3
      // The message's trail.
      if (path.length) {
        ctx.lineWidth = 1.25
        ctx.strokeStyle = "rgba(62,224,158,0.55)"
        ctx.beginPath()
        for (let k = 0; k <= hop && k < path.length - 1; k++) {
          const [ax, ay] = centre(phones[path[k]]), [bx, by] = centre(phones[path[k + 1]])
          const t = k < hop ? 1 : hopT
          ctx.moveTo(ax, ay + drop); ctx.lineTo(ax + (bx - ax) * t, ay + drop + (by - ay) * t)
        }
        ctx.stroke()
      }
      const W = pw(), H = ph()
      for (const p of phones) {
        const near = Math.max(0, 1 - Math.hypot(p.x + W / 2 - mouse.x, p.y + H / 2 - mouse.y) / 120)
        const v = Math.max(p.level, near * near)
        const y = p.y + drop
        if (y > h) continue
        ctx.fillStyle = p.mint > 0.02 ? `rgba(62,224,158,${0.25 + p.mint * 0.75})` : v < 0.02 ? "#1c1c1e" : `rgba(245,245,247,${0.1 + v * 0.8})`
        ctx.beginPath(); ctx.roundRect(p.x, y, W, H, W * 0.28); ctx.fill()
      }
    }

    const tick = (now: number) => {
      raf = visible ? requestAnimationFrame(tick) : 0
      if (now - last < 32) return
      last = now; born ||= now
      let dirty = rise < 1 || moved; moved = false
      rise = Math.min(1, (now - born) / 1200)
      if (rise >= 1) {
        if (Math.random() < 0.25 && phones.length) {
          const p = phones[Math.floor(Math.random() * phones.length)]
          const lit = phones.reduce((n, q) => n + (q.goal > 0 ? 1 : 0), 0) / phones.length
          p.goal = p.goal > 0 ? 0 : lit < 0.2 ? 0.35 + Math.random() * 0.5 : 0
        }
        if (!path.length && now > nextHop) { path = makePath(); hop = 0; hopT = 0; if (path.length) phones[path[0]].mint = 1 }
        if (path.length) {
          hopT += 0.09; dirty = true
          if (hopT >= 1) {
            hop++; hopT = 0
            if (hop < path.length) phones[path[hop]].mint = 1
            if (hop >= path.length - 1) { path = []; nextHop = now + 2200 }
          }
        }
      }
      const onPath = new Set(path)
      phones.forEach((p, i) => {
        const d = p.goal - p.level
        if (Math.abs(d) > 0.01) { p.level += d * 0.12; dirty = true }
        if (p.mint > 0 && !onPath.has(i)) { p.mint = Math.max(0, p.mint - 0.03); dirty = true }
      })
      if (dirty) draw()
    }

    const move = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse" || !visible) return
      const r = canvas.getBoundingClientRect()
      mouse.x = ev.clientX - r.left; mouse.y = ev.clientY - r.top; moved = true
    }
    build()
    const ro = new ResizeObserver(build); ro.observe(canvas)
    if (still) return () => ro.disconnect()
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(tick) })
    io.observe(canvas)
    window.addEventListener("pointermove", move, { passive: true })
    raf = requestAnimationFrame(tick)
    return () => { visible = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener("pointermove", move) }
  }, [])
  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} />
}
