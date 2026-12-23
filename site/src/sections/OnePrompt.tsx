import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { LuDownload, LuSmartphone, LuBookOpen, LuShieldCheck, LuSparkles, LuChevronRight, LuArrowUpRight } from "react-icons/lu"
import { FaApple } from "react-icons/fa"
import { SiAndroid } from "react-icons/si"
import { CopyButton } from "@/components/CopyButton"
import { CLAUDE_PROMPT, INSTALLERS, INSTALL_DOC, APK_URL, IPA_URL } from "@/lib/site"
import { btn } from "@/lib/ui"
import { cn } from "@/lib/utils"

type Plat = "android" | "iphone" | "claude"
const SOURCE = "https://swastikkkkk.github.io/NoBars/altstore.json"
const ALTSTORE = `altstore://source?url=${encodeURIComponent(SOURCE)}`
const SIDESTORE = `sidestore://source?url=${encodeURIComponent(SOURCE)}`
const OBTAINIUM = "obtainium://add/https://github.com/Swastikkkkk/NoBars"

function Steps({ items, className }: { items: [string, string][]; className?: string }) {
  return (
    <ol className={cn("mt-8 border-b border-line", className)}>
      {items.map(([t, d], i) => (
        <li key={t} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 border-t border-line py-4">
          <span className="pt-px font-mono text-[14px] text-mute tabular-nums">{String(i + 1).padStart(2, "0")}</span>
          <div>
            <div className="text-[16px] font-medium leading-snug">{t}</div>
            <div className="mt-1 text-[15px] leading-snug text-dim">{d}</div>
          </div>
        </li>
      ))}
    </ol>
  )
}

function Qr({ svg, label }: { svg: string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      {/* Always black on white so every camera can read it. */}
      <div className="rounded-2xl bg-white p-4 shadow-[0_1px_0_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.18)] ring-1 ring-black/5" style={{ width: 196, height: 196 }}
        role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-3 text-[14px] text-mute">{label}</p>
    </div>
  )
}

function Code({ text }: { text: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-bg p-1.5 pl-3">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-1 font-mono text-[12px] text-dim">{text}</code>
      <CopyButton text={text} />
    </div>
  )
}

/** Get NoBars: picks the right path for the visitor's device, with a QR code on desktop. */
export function OnePrompt() {
  const [plat, setPlat] = useState<Plat>("android")
  const [mobile, setMobile] = useState(false)
  const [qr, setQr] = useState("")
  const [iosQr, setIosQr] = useState("")
  useEffect(() => {
    const ua = navigator.userAgent
    const ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua)
    setMobile(ios || android)
    if (ios || new URLSearchParams(location.search).get("get") === "iphone") setPlat("iphone")
    const opts = { type: "svg" as const, margin: 0, color: { dark: "#000000", light: "#ffffff" }, errorCorrectionLevel: "M" as const }
    QRCode.toString(APK_URL, opts).then(setQr)
    QRCode.toString(IPA_URL, opts).then(setIosQr)
  }, [])

  const tabs: [Plat, React.ReactNode, string][] = [
    ["android", <SiAndroid key="a" className="size-4" />, "Android"],
    ["iphone", <FaApple key="i" className="size-4" />, "iPhone"],
    ["claude", <LuSparkles key="c" className="size-4" />, "With Claude"],
  ]

  return (
    <section id="install" className="wrap scroll-mt-20 py-20 md:py-28">
      <div className="grid items-end gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h2 className="title">Get NoBars.</h2>
          <p className="lede mt-4 max-w-[40rem]">Free. Takes a minute. Scan the code with your phone and it downloads.</p>
        </div>
        <div role="tablist" aria-label="Install for" className="flex w-fit max-w-full rounded-full border border-line p-1">
          {tabs.map(([k, icon, label]) => (
            <button key={k} type="button" role="tab" aria-selected={plat === k} onClick={() => setPlat(k)}
              className={cn("flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[14px] font-medium transition-colors sm:gap-2 sm:px-5 sm:text-[15px]", plat === k ? "bg-ink text-bg" : "text-dim hover:text-ink")}>
              {icon}{label}
            </button>
          ))}
        </div>
      </div>

      <div className="reveal mt-10 rounded-[2rem] bg-panel p-6 sm:p-10 md:p-14">
        {plat === "android" && (
          <div className="grid items-start gap-10 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16">
            <div className="min-w-0">
              <h3 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] md:text-[34px]">Android 10 or newer</h3>
              <p className="mt-2 max-w-[34rem] text-[17px] leading-snug text-dim">One tap to download. Or add it to Obtainium and it updates itself on every release.</p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a href={APK_URL} className={btn("primary", "lg")}><LuDownload /> Download NoBars.apk</a>
                <a href={OBTAINIUM} className={btn("outline", "lg")}>Add to Obtainium</a>
              </div>
              <span className="mt-3 block text-[14px] text-mute">5 MB · free · Obtainium is a free app at obtainium.imranr.dev</span>
              <Steps items={([
                ["Scan the code with your Android camera", "The download starts right away. Or open this page on your phone and tap Download."],
                ["Open the downloaded file", "From the notification or your Downloads."],
                ["Allow installs from your browser", "Android asks once. Tap Settings, turn on Allow, go back."],
                ["Tap Install, then Open", "If Play Protect warns, tap More details, then Install anyway. It's not on the Play Store yet."],
              ] as [string, string][]).filter(([t]) => !(mobile && t.startsWith("Scan")))} />
            </div>
            {!mobile && qr && <Qr svg={qr} label="Scan with your Android phone" />}
          </div>
        )}

        {plat === "iphone" && (
          <div>
            <div className="grid items-start gap-10 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16">
              <div className="min-w-0">
                <h3 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] md:text-[34px]">iPhone, iOS 26 or newer</h3>
                <p className="mt-2 max-w-[34rem] text-[17px] leading-snug text-dim">Install from AltStore or SideStore. NoBars then updates and renews itself, no computer needed each week.</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <a href={ALTSTORE} className={btn("primary", "lg")}><FaApple /> Add to AltStore</a>
                  <a href={SIDESTORE} className={btn("outline", "lg")}>Add to SideStore</a>
                </div>
                <Steps items={([
                  ["Scan the code with your iPhone camera", "NoBars.ipa downloads to Files."],
                  ["Open it with AltStore or SideStore", "Share the file to AltStore (or SideStore) and it installs. Or tap Add to AltStore above for auto updates."],
                  ["First time only: get AltStore", "Free from altstore.io. It needs a computer once, never again after that."],
                ] as [string, string][]).filter(([t]) => !(mobile && t.startsWith("Scan")))} />
              </div>
              {!mobile && iosQr && <Qr svg={iosQr} label="Scan with your iPhone" />}
            </div>

            <details className="group mt-10">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-[16px] text-dim transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                No AltStore? Install from a computer instead <LuChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
              </summary>
              <div className="mt-6 grid gap-10 border-t border-line pt-8 md:grid-cols-2 md:gap-12">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[18px] font-semibold tracking-tight"><LuSmartphone className="size-5 text-mint" /> Windows or Mac</div>
                  <Steps className="mt-5" items={[
                    ["Install Sideloadly", "Free, from sideloadly.io."],
                    ["Plug in your iPhone", "Tap Trust on the phone."],
                    ["Drop in the NoBars file", "Sign in with your Apple ID and press Start."],
                    ["Trust it once", "Settings, General, VPN & Device Management, your Apple ID, Trust."],
                  ]} />
                  <a href={IPA_URL} className={btn("primary", "md", "mt-6")}><LuDownload /> NoBars for iPhone (.ipa)</a>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[18px] font-semibold tracking-tight"><FaApple className="size-5" /> Mac with Xcode</div>
                  <p className="mt-3 text-[16px] leading-snug text-dim">Plug in your iPhone and run one line. It builds and installs NoBars for you.</p>
                  <div className="mt-5"><Code text={INSTALLERS[2].cmd} /></div>
                  <p className="mt-5 flex items-start gap-2 text-[14px] leading-snug text-mute"><LuShieldCheck className="mt-0.5 size-4 shrink-0" /> Installed this way with a free Apple ID, apps need reinstalling every 7 days. Apple's rule.</p>
                </div>
              </div>
            </details>
          </div>
        )}

        {plat === "claude" && (
          <div>
            <h3 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] md:text-[34px]">Let Claude do it</h3>
            <p className="mt-2 max-w-[38rem] text-[17px] leading-snug text-dim">Plug in your phone, open Claude Code, paste this. It handles Android or iPhone, on Mac, Windows or Linux.</p>
            <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-bg">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                <span className="text-[13px] text-mute">Prompt for Claude</span>
                <CopyButton text={CLAUDE_PROMPT} label="Copy prompt" className="border-transparent bg-ink text-bg hover:bg-ink hover:text-bg hover:opacity-85" />
              </div>
              <p className="break-words px-4 py-4 font-mono text-[13px] leading-relaxed text-dim">{CLAUDE_PROMPT}</p>
            </div>
            <details className="group mt-8">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-[16px] text-dim transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                Prefer a terminal? <LuChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
              </summary>
              <ul className="mt-5 border-b border-line">
                {INSTALLERS.map(i => (
                  <li key={i.id} className="grid grid-cols-1 gap-2 border-t border-line py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center sm:gap-4">
                    <span className="text-[14px] text-dim">{i.phone} · {i.from}</span>
                    <Code text={i.cmd} />
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </div>

      <a href={INSTALL_DOC} target="_blank" rel="noreferrer" className="link mt-6 inline-flex items-center gap-2 text-[16px]">
        <LuBookOpen aria-hidden className="size-4" /> Full install guide <LuArrowUpRight aria-hidden className="size-4" />
      </a>
    </section>
  )
}
