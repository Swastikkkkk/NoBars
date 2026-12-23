import { cn } from "@/lib/utils"

const variants = {
  primary: "bg-ink text-bg hover:opacity-85",
  outline: "border border-mute text-ink hover:border-ink",
  ghost: "text-dim hover:text-ink",
} as const
const sizes = { sm: "h-9 px-4 text-[14px]", md: "h-11 px-5 text-[15px]", lg: "h-12 px-6 text-base" } as const

/** Lazarus-style pill button classes. */
export function btn(variant: keyof typeof variants = "primary", size: keyof typeof sizes = "lg", className?: string) {
  return cn("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition [&_svg]:size-4 [&_svg]:shrink-0", variants[variant], sizes[size], className)
}
