import { cn } from "@/lib/utils"

/** A titanium-style device frame around a real app screen. */
export function Phone({ src, alt, className, eager }: { src: string; alt: string; className?: string; eager?: boolean }) {
  return (
    <div className={cn(
      "relative aspect-[640/1391] rounded-[2.9rem] p-[6px]",
      "bg-[linear-gradient(145deg,#3a3a3c,#151516_40%,#2c2c2e)] shadow-[0_40px_120px_-30px_rgba(0,0,0,1),inset_0_0_0_1px_rgba(255,255,255,0.12)]",
      className)}>
      <div className="relative h-full w-full overflow-hidden rounded-[2.5rem] bg-black ring-1 ring-black">
        <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover object-top" />
      </div>
    </div>
  )
}
