import { useEffect } from "react"
import { createPortal } from "react-dom"
import gsap from "gsap"
import { LuX } from "react-icons/lu"
import { IPhone, AndroidPhone } from "@/components/Devices"
import { MockApp, type Tab } from "@/components/MockApp"

/** Opens a phone full size running a live, tappable NoBars demo. */
export function DemoModal({ tab, android, onClose }: { tab: Tab; android?: boolean; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", k)
    document.body.style.overflow = "hidden"
    gsap.fromTo(".demo-device", { y: 60, scale: 0.92, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "expo.out" })
    gsap.fromTo(".demo-bg", { opacity: 0 }, { opacity: 1, duration: 0.3 })
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = "" }
  }, [onClose])
  const Frame = android ? AndroidPhone : IPhone
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="demo-bg absolute inset-0 bg-black/75 backdrop-blur-xl" onClick={onClose} />
      <div className="relative flex flex-col items-center">
        <div className="demo-device" style={{ width: "min(380px, calc(84vh * 640 / 1391))" }}>
          <Frame><MockApp initial={tab} android={android} /></Frame>
        </div>
        <p className="mt-5 text-center text-[13px] text-white/50">Live demo · tap around, send a message, switch tabs</p>
      </div>
      <button onClick={onClose} aria-label="Close demo" className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20">
        <LuX className="h-5 w-5" />
      </button>
    </div>,
    document.body,
  )
}
