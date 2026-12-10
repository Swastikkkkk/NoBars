import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { LuDownload, LuSmartphone, LuBookOpen, LuShieldCheck, LuSparkles } from "react-icons/lu"
import { FaApple } from "react-icons/fa"
import { SiAndroid } from "react-icons/si"
import { CopyButton } from "@/components/CopyButton"
import { CLAUDE_PROMPT, INSTALLERS, INSTALL_DOC, APK_URL, IPA_URL } from "@/lib/site"

type Plat = "android" | "iphone" | "claude"
const SOURCE = "https://swastikkkkk.github.io/NoBars/altstore.json"
const IOS_PAGE = "https://swastikkkkk.github.io/NoBars/?get=iphone#install"
const ALTSTORE = `altstore://source?url=${encodeURIComponent(SOURCE)}`
const SIDESTORE = `sidestore://source?url=${encodeURIComponent(SOURCE)}`
const ANDROID_PAGE = "https://swastikkkkk.github.io/NoBars/?get=android#install"
const OBTAINIUM = "obtainium://add/https://github.com/Swastikkkkk/NoBars"

function Steps({ items }: { items: [string, string][] }) {
  return (
    <ol className="mt-6 space-y-4">
      {items.map(([t, d], i) => (
        <li key={t} className="flex gap-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[13px] font-semibold">{i + 1}</span>
          <div><div className="text-[15px] font-medium">{t}</div><div className="mt-0.5 text-[14px] text-white/50">{d}</div></div>
        </li>
      ))}
    </ol>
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
    QRCode.toString(ANDROID_PAGE, opts).then(setQr)
    QRCode.toString(IOS_PAGE, opts).then(setIosQr)
  }, [])

  const tabs: [Plat, React.ReactNode, string][] = [
    ["android", <SiAndroid key="a" className="h-4 w-4 text-[#3ddc84]" />, "Android"],
    ["iphone", <FaApple key="i" className="h-4 w-4" />, "iPhone"],
    ["claude", <LuSparkles key="c" className="h-4 w-4" />, "With Claude"],
  ]

  return (
    <section id="install" className="mx-auto max-w-5xl scroll-mt-24 px-5 py-24">
      <div className="section-heading text-center">
        <h2 className="text-[40px] font-semibold leading-[1.03] sm:text-[60px]"><span className="text-metal">Get NoBars.</span></h2>
        <p className="mt-4 text-[18px] text-white/50">Free. Takes a minute.</p>
      </div>

      <div className="mx-auto mt-10 flex w-fit rounded-full border border-white/10 bg-white/[0.04] p-1">
        {tabs.map(([k, icon, label]) => (
          <button key={k} onClick={() => setPlat(k)} className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors sm:gap-2 sm:px-5 sm:text-[14px] ${plat === k ? "bg-white text-black" : "text-white/65 hover:text-white"}`}>
            {icon}{label}
          </button>
        ))}
      </div>

      <div className="reveal card mx-auto mt-8 max-w-4xl rounded-[28px] p-6 sm:p-10">
        {plat === "android" && (
          <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
            <div>
              <h3 className="text-[26px] font-semibold tracking-[-0.03em]">Android 10 or newer</h3>
              <p className="mt-2 text-[15px] text-white/55">One tap to download. Or add it to Obtainium and it updates itself on every release.</p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a href={APK_URL} className="inline-flex items-center gap-2.5 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-black transition-colors hover:bg-white/90">
                  <LuDownload className="h-5 w-5" /> Download NoBars.apk
                </a>
                <a href={OBTAINIUM} className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3.5 text-[15px] font-medium text-white/90 transition-colors hover:bg-white/5">Add to Obtainium</a>
              </div>
              <span className="mt-2 block text-[13px] text-white/40">5 MB · free · Obtainium is a free app at obtainium.imranr.dev</span>
              <Steps items={([
                ["Scan the code with your Android camera", "Or open this page on your phone, then tap Download."],
                ["Open the downloaded file", "From the notification or your Downloads."],
                ["Allow installs from your browser", "Android asks once. Tap Settings, turn on Allow, go back."],
                ["Tap Install, then Open", "If Play Protect warns, tap More details → Install anyway. It's not on the Play Store yet."],
              ] as [string, string][]).filter(([t]) => !(mobile && t.startsWith("Scan")))} />
            </div>
            {!mobile && qr && (
              <div className="flex flex-col items-center">
                <div className="rounded-2xl bg-white p-4" style={{ width: 188, height: 188 }} dangerouslySetInnerHTML={{ __html: qr }} />
                <p className="mt-3 text-[13px] text-white/50">Scan with your Android phone</p>
              </div>
            )}
          </div>
        )}

        {plat === "iphone" && (
          <div>
            <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
              <div>
                <h3 className="text-[26px] font-semibold tracking-[-0.03em]">iPhone, iOS 26 or newer</h3>
                <p className="mt-2 text-[15px] text-white/55">Install from AltStore or SideStore. NoBars then updates and renews itself, no computer needed each week.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href={ALTSTORE} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[15px] font-semibold text-black transition-colors hover:bg-white/90"><FaApple className="h-4 w-4" /> Add to AltStore</a>
                  <a href={SIDESTORE} className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-[15px] font-medium text-white/90 transition-colors hover:bg-white/5">Add to SideStore</a>
                </div>
                <Steps items={([
                  ["Scan the code with your iPhone camera", "Or open this page on your iPhone."],
                  ["Tap Add to AltStore (or SideStore)", "Then tap Install on NoBars."],
                  ["First time only: get AltStore", "Free from altstore.io. It needs a computer once, never again after that."],
                ] as [string, string][]).filter(([t]) => !(mobile && t.startsWith("Scan")))} />
              </div>
              {!mobile && iosQr && (
                <div className="flex flex-col items-center">
                  <div className="rounded-2xl bg-white p-4" style={{ width: 188, height: 188 }} dangerouslySetInnerHTML={{ __html: iosQr }} />
                  <p className="mt-3 text-[13px] text-white/50">Scan with your iPhone</p>
                </div>
              )}
            </div>
            <details className="group mt-8 border-t border-white/[0.07] pt-6">
              <summary className="cursor-pointer list-none text-[14px] text-white/50 hover:text-white">No AltStore? Install from a computer instead <span className="inline-block transition-transform group-open:rotate-90">›</span></summary>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <div className="flex items-center gap-2 text-[15px] font-semibold"><LuSmartphone className="h-4 w-4" /> Windows or Mac</div>
                  <Steps items={[
                    ["Install Sideloadly", "Free, from sideloadly.io."],
                    ["Plug in your iPhone", "Tap Trust on the phone."],
                    ["Drop in the NoBars file", "Sign in with your Apple ID and press Start."],
                    ["Trust it once", "Settings → General → VPN & Device Management → your Apple ID → Trust."],
                  ]} />
                  <a href={IPA_URL} className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-black hover:bg-white/90"><LuDownload className="h-4 w-4" /> NoBars for iPhone (.ipa)</a>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <div className="flex items-center gap-2 text-[15px] font-semibold"><FaApple className="h-4 w-4" /> Mac with Xcode</div>
                  <p className="mt-3 text-[14px] text-white/50">Plug in your iPhone and run one line. It builds and installs NoBars for you.</p>
                  <div className="mt-4 flex items-center gap-2 rounded-xl bg-black/50 p-2 pl-3">
                    <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12px] text-white/80">{INSTALLERS[2].cmd}</code>
                    <CopyButton text={INSTALLERS[2].cmd} />
                  </div>
                  <p className="mt-4 flex items-start gap-2 text-[13px] text-white/40"><LuShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Installed this way with a free Apple ID, apps need reinstalling every 7 days. Apple's rule.</p>
                </div>
              </div>
            </details>
          </div>
        )}

        {plat === "claude" && (
          <div>
            <h3 className="text-[26px] font-semibold tracking-[-0.03em]">Let Claude do it</h3>
            <p className="mt-2 text-[15px] text-white/55">Plug in your phone, open Claude Code, paste this. It handles Android or iPhone, on Mac, Windows or Linux.</p>
            <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-black/50">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <span className="text-[12px] text-white/45">Prompt for Claude</span>
                <CopyButton text={CLAUDE_PROMPT} label="Copy prompt" className="border-transparent bg-white text-black hover:bg-white/90 hover:text-black" />
              </div>
              <p className="px-4 py-4 font-mono text-[13px] leading-relaxed text-white/80">{CLAUDE_PROMPT}</p>
            </div>
            <details className="group mt-6">
              <summary className="cursor-pointer list-none text-[14px] text-white/50 hover:text-white">Prefer a terminal? <span className="inline-block transition-transform group-open:rotate-90">›</span></summary>
              <div className="mt-4 space-y-2">
                {INSTALLERS.map(i => (
                  <div key={i.id} className="flex items-center gap-3 rounded-xl bg-black/40 p-2 pl-3">
                    <span className="w-40 shrink-0 text-[13px] text-white/60">{i.phone} · {i.from}</span>
                    <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12px] text-white/80">{i.cmd}</code>
                    <CopyButton text={i.cmd} />
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}
      </div>
      <a href={INSTALL_DOC} target="_blank" rel="noreferrer" className="mx-auto mt-6 flex w-fit items-center gap-2 text-[13px] text-white/40 transition-colors hover:text-white">
        <LuBookOpen className="h-4 w-4" /> Full install guide
      </a>
    </section>
  )
}
