import { LogoMark } from "@/components/Logo"
import { REPO } from "@/lib/site"

export function Footer() {
  return (
    <footer className="border-t border-line py-12 text-[16px] text-mute">
      <div className="wrap mb-10 flex flex-wrap items-center justify-between gap-6">
        <a href="#top" className="flex items-center gap-3 text-xl font-semibold tracking-tight text-ink"><LogoMark className="size-9" /> NoBars</a>
        <ul className="flex flex-wrap gap-x-8 gap-y-3 text-lg font-medium text-ink">
          <li><a href="#how" className="hover:underline hover:underline-offset-4">How it works</a></li>
          <li><a href="#install" className="hover:underline hover:underline-offset-4">Install</a></li>
          <li><a href="#faq" className="hover:underline hover:underline-offset-4">FAQ</a></li>
          <li><a href={REPO} target="_blank" rel="noreferrer" className="hover:underline hover:underline-offset-4">GitHub</a></li>
        </ul>
      </div>
      <div className="wrap flex flex-col gap-3 md:flex-row md:justify-between">
        <p>Built by Swastik Dutt. Free and open source.</p>
        <p>Works with Wi-Fi and mobile data off. Nothing goes to a server.</p>
      </div>
    </footer>
  )
}
