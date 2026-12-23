import { StarsBackground } from "@/components/ui/stars-background"
import { ShootingStars } from "@/components/ui/shooting-stars"

/** Site-wide night sky: plain black, faint stars, the odd shooting star. Never colored. */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <StarsBackground starDensity={0.00012} className="opacity-70" />
      <ShootingStars minDelay={2600} maxDelay={6200} starColor="#ffffff" trailColor="#8e8e93" starWidth={9} starHeight={1} className="opacity-60" />
    </div>
  )
}
