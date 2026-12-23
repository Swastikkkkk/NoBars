import { useState } from "react"
import { IPhone, AndroidPhone } from "@/components/Devices"
import { MockApp, type Tab } from "@/components/MockApp"
import { cn } from "@/lib/utils"

const TABS: [Tab, string][] = [["home", "Home"], ["chat", "Chat"], ["map", "Live map"]]

/** A working NoBars on the page: an iPhone and an Android in the same group. */
export function TryIt() {
  const [tab, setTab] = useState<Tab>("chat")
  return (
    <section id="try" className="wrap scroll-mt-16 py-16 md:py-24">
      <div className="mb-8 grid items-end gap-x-16 gap-y-7 md:mb-10 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h2 className="title">Try it here.</h2>
          <p className="lede mt-4 max-w-[40rem]">A working NoBars, no install. Send Kabir a message, turn on SOS, or watch him walk to you on the map.</p>
        </div>
        <div className="flex flex-wrap gap-1.5 md:gap-2">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}
              className={cn("h-11 rounded-full border px-4 text-[15px] transition md:text-[16px]", tab === k ? "border-ink bg-ink text-bg" : "border-line bg-bg text-dim hover:border-mute hover:text-ink")}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative flex items-end justify-center gap-6 overflow-hidden rounded-[2rem] bg-panel px-6 pt-10 md:gap-14 md:pt-14">
        <div className="w-[min(300px,72vw)] translate-y-[14%]">
          <IPhone><MockApp key={tab} initial={tab} /></IPhone>
          <p className="mt-4 text-center text-[14px] text-mute">iPhone</p>
        </div>
        <div className="hidden w-[260px] translate-y-[22%] sm:block">
          <AndroidPhone><MockApp key={tab} initial={tab === "home" ? "map" : tab} android /></AndroidPhone>
        </div>
      </div>
      <p className="mt-5 text-[15px] text-mute">Both phones are live. Tap anything.</p>
    </section>
  )
}
