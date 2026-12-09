import { useEffect, useRef } from "react"

type Node = { x: number; y: number; vx: number; vy: number; r: number }

/**
 * The mesh, drawn in lines: phones drift, nearby ones link up, and every few
 * seconds a message hops node to node across the field. Monochrome, light, and
 * paused when off screen.
 */
export function MeshCanvas({ className, density = 0.00009 }: { className?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext("2d")!
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let w = 0, h = 0, dpr = 1, nodes: Node[] = [], raf = 0, visible = true
    const link = 150
    let path: number[] = [], hop = 0, hopT = 0, nextPulse = 0

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = canvas.clientWidth; h = canvas.clientHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.max(36, Math.min(110, Math.round(w * h * density)))
      nodes = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.12, vy: (Math.random() - 0.5) * 0.12, r: Math.random() * 1.2 + 0.6,
      }))
      path = []
    }

    // Greedy hop path from a left node toward a right node through neighbours.
    const makePath = () => {
      const left = nodes.filter(n => n.x < w * 0.25), right = nodes.filter(n => n.x > w * 0.75)
      if (!left.length || !right.length) return []
      let cur = nodes.indexOf(left[Math.floor(Math.random() * left.length)])
      const goal = nodes[nodes.indexOf(right[Math.floor(Math.random() * right.length)])]
      const out = [cur]
      for (let i = 0; i < 24; i++) {
        const c = nodes[cur]
        let best = -1, bestD = Infinity
        nodes.forEach((n, j) => {
          if (out.includes(j)) return
          const d = Math.hypot(n.x - c.x, n.y - c.y)
          if (d > link || n.x <= c.x) return
          const g = Math.hypot(goal.x - n.x, goal.y - n.y)
          if (g < bestD) { bestD = g; best = j }
        })
        if (best < 0) break
        out.push(best); cur = best
        if (nodes[best].x > w * 0.75) break
      }
      return out.length > 3 ? out : []
    }

    let last = 0
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || document.hidden || t - last < 30) return
      last = t
      ctx.clearRect(0, 0, w, h)
      for (const n of nodes) {
        n.x += n.vx; n.y += n.vy
        if (n.x < 0 || n.x > w) n.vx *= -1
        if (n.y < 0 || n.y > h) n.vy *= -1
      }
      ctx.lineWidth = 1
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          if (d < link) {
            ctx.strokeStyle = `rgba(255,255,255,${(1 - d / link) * 0.11})`
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
          }
        }
      }
      for (const n of nodes) {
        ctx.fillStyle = "rgba(255,255,255,0.55)"
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill()
      }
      // The message.
      if (!path.length && t > nextPulse) { path = makePath(); hop = 0; hopT = 0 }
      if (path.length) {
        for (let k = 0; k < hop; k++) {
          const a = nodes[path[k]], b = nodes[path[k + 1]]
          ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1.4
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
        }
        const a = nodes[path[hop]], b = nodes[path[hop + 1]]
        hopT += reduce ? 1 : 0.07
        const e = Math.min(1, hopT)
        const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e
        const g = ctx.createRadialGradient(x, y, 0, x, y, 18)
        g.addColorStop(0, "rgba(255,255,255,0.9)"); g.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill()
        if (hopT >= 1) {
          hop++; hopT = 0
          if (hop >= path.length - 1) { path = []; nextPulse = t + 1800 }
        }
      }
    }

    resize()
    const ro = new ResizeObserver(resize); ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }); io.observe(canvas)
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [density])
  return <canvas ref={ref} className={className} aria-hidden />
}
