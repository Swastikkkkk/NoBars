import { useState } from "react"
import { LuPlus } from "react-icons/lu"
import { cn } from "@/lib/utils"

const faqs = [
  ["Does it really need no internet?", "Yes. Phones talk directly over Bluetooth and Wi-Fi. No towers, no routers, no servers."],
  ["Does it work on Android?", "Yes. iPhones and Android phones share one mesh, with chat, location, SOS and calls."],
  ["How far does it reach?", "About 10 to 30 m per phone. Every NoBars phone in between extends it, even strangers', up to 10 hops."],
  ["Can strangers read my messages?", "No. Phones outside your group carry your messages sealed. Only phones with your group code can open them. Calls only travel through your own group."],
  ["Is it private?", "Everything is encrypted with your group code and signed by each phone. Nothing touches a server."],
  ["Does it cost anything?", "No. It's free."],
]

export function Faq() {
  const [open, setOpen] = useState<number | null>(0)

  return (
    <section id="faq" className="wrap scroll-mt-20 py-20 md:py-28">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28">
          <h2 className="title">Questions.</h2>
          <p className="lede mt-4 max-w-[28rem]">Short answers. The rest is in the source.</p>
        </div>
        <ul className="border-b border-line">
          {faqs.map(([q, a], i) => {
            const on = open === i
            return (
              <li key={q} className="border-t border-line">
                <button type="button" onClick={() => setOpen(on ? null : i)} aria-expanded={on} aria-controls={`faq-${i}`}
                  className="group flex w-full items-center justify-between gap-6 py-5 text-left md:py-6">
                  <span className={cn("text-xl font-semibold tracking-tight transition-colors md:text-2xl", on ? "text-ink" : "text-dim group-hover:text-ink")}>{q}</span>
                  <LuPlus aria-hidden className={cn("size-5 shrink-0 text-mute transition-transform duration-300", on && "rotate-45 text-ink")} />
                </button>
                <div id={`faq-${i}`} className={cn("grid transition-[grid-template-rows] duration-300", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} inert={!on}>
                  <p className="overflow-hidden text-lg leading-snug text-dim">
                    <span className="block max-w-[38rem] pb-6">{a}</span>
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
