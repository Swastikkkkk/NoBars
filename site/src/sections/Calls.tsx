import { useRef } from "react"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { LuPhone, LuVideo, LuBluetooth, LuWifi, LuCheck, LuMinus } from "react-icons/lu"
import { Section } from "@/components/Section"

const rows: { label: string; ios: string | boolean; android: string | boolean }[] = [
  { label: "Rings, accept or decline", ios: true, android: true },
  { label: "Voice, phone to phone", ios: "Direct Wi-Fi", android: "Bluetooth" },
  { label: "Voice through other phones", ios: true, android: true },
  { label: "Video", ios: "In Wi-Fi range", android: false },
  { label: "Keeps going with the screen locked", ios: true, android: true },
  { label: "Wi-Fi drops mid-call", ios: "Carries on over the mesh", android: "n/a" },
]

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <LuCheck className="mx-auto h-4 w-4 text-white" aria-label="Yes" />
  if (v === false) return <LuMinus className="mx-auto h-4 w-4 text-white/30" aria-label="No" />
  return <span className="text-[13px] text-white/70">{v}</span>
}

export function Calls() {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    gsap.utils.toArray<HTMLElement>(".call-ring").forEach((el, i) => {
      gsap.fromTo(el, { scale: 0.6, opacity: 0.45 }, { scale: 1.9, opacity: 0, duration: 2.4, ease: "power1.out", repeat: -1, delay: i * 0.8 })
    })
    gsap.to(".call-wave span", { scaleY: 1, duration: 0.35, ease: "sine.inOut", stagger: { each: 0.08, repeat: -1, yoyo: true } })
  }, { scope: root })

  return (
    <Section id="calls" eyebrow="Calls" title="Call your crew with zero bars."
      intro="Calls ring like a normal phone call. Voice and video work between any two phones, iPhone or Android. Two iPhones in range get full video over direct Wi-Fi. Otherwise voice and a small video picture hop phone to phone over Bluetooth.">
      <div ref={root} className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="reveal relative flex min-h-[320px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-line bg-surface p-8">
          <div className="relative flex h-28 w-28 items-center justify-center">
            {[0, 1, 2].map(i => <span key={i} className="call-ring absolute inset-0 rounded-full border border-white/25" />)}
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white text-black">
              <LuPhone className="h-8 w-8" />
            </div>
          </div>
          <div className="mt-8 text-[19px] font-semibold tracking-tight">Zoya is calling</div>
          <div className="mt-1 text-[14px] text-white/50">Encrypted · via mesh · no internet</div>
          <div className="call-wave mt-6 flex h-8 items-center gap-1" aria-hidden>
            {[0.5, 0.9, 0.4, 1, 0.6, 0.85, 0.35, 0.7, 0.95, 0.45].map((h, i) => (
              <span key={i} className="block w-1 origin-center rounded-full bg-white/70" style={{ height: `${h * 100}%`, transform: "scaleY(0.25)" }} />
            ))}
          </div>
        </div>

        <div className="reveal overflow-hidden rounded-3xl border border-line bg-surface">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-[13px] text-white/50">
                <th className="px-5 py-4 font-medium" />
                <th className="px-3 py-4 text-center font-medium">
                  <span className="inline-flex items-center gap-1.5"><LuWifi className="h-3.5 w-3.5" /><LuVideo className="h-3.5 w-3.5" /> iPhone + iPhone</span>
                </th>
                <th className="px-3 py-4 text-center font-medium">
                  <span className="inline-flex items-center gap-1.5"><LuBluetooth className="h-3.5 w-3.5" /> With Android</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.label} className="border-b border-line last:border-0">
                  <td className="px-5 py-3.5 text-[14px] text-white/80">{r.label}</td>
                  <td className="px-3 py-3.5 text-center"><Cell v={r.ios} /></td>
                  <td className="px-3 py-3.5 text-center"><Cell v={r.android} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line px-5 py-4 text-[13px] leading-relaxed text-white/45">
            Over Bluetooth, video is a small picture at about 2 frames a second and voice always goes first. Every extra hop adds a little delay.
          </p>
        </div>
      </div>
    </Section>
  )
}
