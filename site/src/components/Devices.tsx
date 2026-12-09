import type React from "react"
import { cn } from "@/lib/utils"

/** iPhone 17 Pro style: titanium band, thin black bezel, side buttons, glass sheen. */
export function IPhone({ src, alt, className, eager, children }: { src?: string; alt?: string; className?: string; eager?: boolean; children?: React.ReactNode }) {
  return (
    <div className={cn("relative aspect-[640/1391]", className)}>
      {/* side buttons */}
      <span className="absolute -left-[3px] top-[17%] h-[4.5%] w-[4px] rounded-l-[2px] bg-[linear-gradient(90deg,#6b6b70,#2b2b2e)]" />
      <span className="absolute -left-[3px] top-[25%] h-[8%] w-[4px] rounded-l-[2px] bg-[linear-gradient(90deg,#6b6b70,#2b2b2e)]" />
      <span className="absolute -left-[3px] top-[35%] h-[8%] w-[4px] rounded-l-[2px] bg-[linear-gradient(90deg,#6b6b70,#2b2b2e)]" />
      <span className="absolute -right-[3px] top-[27%] h-[12%] w-[4px] rounded-r-[2px] bg-[linear-gradient(270deg,#6b6b70,#2b2b2e)]" />
      {/* titanium band */}
      <div className="absolute inset-0 rounded-[15%/7%] bg-[linear-gradient(135deg,#9a9aa0_0%,#4a4a4f_18%,#2a2a2d_50%,#55555a_82%,#a5a5aa_100%)] p-[1.6%] shadow-[0_50px_120px_-30px_rgba(0,0,0,1),0_20px_40px_-20px_rgba(0,0,0,0.8)]">
        <div className="h-full w-full rounded-[14%/6.5%] bg-[#0a0a0a] p-[3.2%] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
          <div className="relative h-full w-full overflow-hidden rounded-[11.5%/5.4%] bg-black">
            {children ?? <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover object-top" />}
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.10)_0%,rgba(255,255,255,0.02)_30%,transparent_45%)]" />
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 rounded-[15%/7%] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),inset_0_-1px_1px_rgba(0,0,0,0.6)]" />
    </div>
  )
}

/** Pixel-style Android: flat aluminium frame, punch-hole camera, buttons on the right. */
export function AndroidPhone({ src, alt, className, time = "9:41", children }: { src?: string; alt?: string; className?: string; time?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("relative aspect-[640/1391]", className)}>
      <span className="absolute -right-[3px] top-[20%] h-[6%] w-[4px] rounded-r-[2px] bg-[linear-gradient(270deg,#8c8c90,#3a3a3d)]" />
      <span className="absolute -right-[3px] top-[29%] h-[12%] w-[4px] rounded-r-[2px] bg-[linear-gradient(270deg,#8c8c90,#3a3a3d)]" />
      <div className="absolute inset-0 rounded-[11%/5%] bg-[linear-gradient(160deg,#c9c9cc_0%,#77777b_12%,#3c3c3f_45%,#6e6e72_88%,#bdbdc0_100%)] p-[1.4%] shadow-[0_50px_120px_-30px_rgba(0,0,0,1),0_20px_40px_-20px_rgba(0,0,0,0.8)]">
        <div className="h-full w-full rounded-[10%/4.6%] bg-[#070707] p-[2.6%]">
          <div className="relative h-full w-full overflow-hidden rounded-[8.5%/3.9%] bg-black [container-type:inline-size]">
            {children ?? <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover object-top" />}
            {/* Android status bar over the screen's own top bar */}
            <div className="absolute inset-x-0 top-0 flex h-[6.4%] items-center justify-between bg-[#0d0d12] px-[7%] text-[6cqw] font-medium text-white">
              <span>{time}</span>
              <span className="flex items-center gap-[0.35em] opacity-90">
                <svg viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em]" fill="currentColor"><path d="M12 18.5 1.5 8a14.8 14.8 0 0 1 21 0Z" opacity=".95" /></svg>
                <svg viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em]" fill="currentColor"><path d="M2 22h20V2Z" opacity=".35" /></svg>
                <svg viewBox="0 0 24 24" className="h-[1.15em] w-[1.15em]" fill="currentColor"><rect x="7" y="2.5" width="10" height="19" rx="2" opacity=".35" /><rect x="7" y="7" width="10" height="14.5" rx="2" /></svg>
              </span>
            </div>
            {/* punch-hole camera */}
            <span className="absolute left-1/2 top-[2%] h-[3.4%] w-auto aspect-square -translate-x-1/2 rounded-full bg-black shadow-[0_0_0_1.5px_rgba(255,255,255,0.06),inset_0_0_3px_rgba(80,110,160,0.6)]" />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.09)_0%,transparent_40%)]" />
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 rounded-[11%/5%] shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),inset_0_-1px_1px_rgba(0,0,0,0.6)]" />
    </div>
  )
}
