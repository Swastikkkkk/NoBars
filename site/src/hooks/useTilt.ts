import { useEffect, type RefObject } from "react"
import gsap from "gsap"

/** Gentle 3D tilt toward the pointer, eased by GSAP. Off for touch and reduced motion. */
export function useTilt(ref: RefObject<HTMLElement | null>, max = 6) {
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) return
    gsap.set(el, { transformPerspective: 900, transformStyle: "preserve-3d" })
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3.out" })
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3.out" })
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      ry(((e.clientX - r.left) / r.width - 0.5) * max * 2)
      rx(-((e.clientY - r.top) / r.height - 0.5) * max * 2)
    }
    const leave = () => { rx(0); ry(0) }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerleave", leave)
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave) }
  }, [ref, max])
}
