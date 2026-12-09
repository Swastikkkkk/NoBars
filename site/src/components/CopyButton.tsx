import { useState } from "react"
import { LuCheck, LuCopy } from "react-icons/lu"
import { cn } from "@/lib/utils"

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const t = document.createElement("textarea")
      t.value = text
      document.body.appendChild(t)
      t.select()
      document.execCommand("copy")
      t.remove()
    }
    setDone(true)
    setTimeout(() => setDone(false), 1800)
  }
  return (
    <button type="button" onClick={copy} aria-label={done ? "Copied" : label}
      className={cn("inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[13px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white", className)}>
      {done ? <LuCheck className="h-3.5 w-3.5" /> : <LuCopy className="h-3.5 w-3.5" />}
      {done ? "Copied" : label}
    </button>
  )
}
