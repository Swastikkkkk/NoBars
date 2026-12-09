import { useState } from "react"
import { LuLaptop, LuMonitorSmartphone, LuExternalLink, LuSmartphone, LuDownload, LuSparkles } from "react-icons/lu"
import { Section } from "@/components/Section"
import { RELEASES, APK_URL, IPA_URL, CLAUDE_PROMPT, INSTALLERS } from "@/lib/site"
import { CopyButton } from "@/components/CopyButton"
import { useLatestVersion } from "@/hooks/useLatestVersion"
import { cn } from "@/lib/utils"

type Step = { title: string; body: React.ReactNode }

const code = (t: string) => <code className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[13px] text-white/80">{t}</code>
const link = (href: string, t: string) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-white underline underline-offset-4 decoration-white/30 hover:decoration-white">{t}<LuExternalLink className="h-3 w-3" /></a>
)
const iosCmd = INSTALLERS.find(i => i.id === "ios-mac")!.cmd

const claude: Step[] = [
  { title: "Plug in your phone", body: <>Android: turn on USB debugging. iPhone: unlock it and tap Trust. Several phones at once is fine.</> },
  { title: "Open Claude", body: <>Claude Code in a terminal, or Claude with access to your computer.</> },
  { title: "Paste the prompt", body: <><span className="mb-2 block">It tells Claude to follow the install guide for your exact phone and computer.</span><CopyButton text={CLAUDE_PROMPT} label="Copy prompt" /></> },
  { title: "Tap once if asked", body: <>Claude does everything it can and only asks for taps on the phone, like Allow or Trust.</> },
]

const noMac: Step[] = [
  { title: "Download the app file", body: <>Download {link(IPA_URL, "NoBars-unsigned.ipa")} (always the latest version).</> },
  { title: "Install Sideloadly", body: <>Get {link("https://sideloadly.io", "Sideloadly")} for Windows or macOS (AltStore works too). Plug in your iPhone with a cable.</> },
  { title: "Sign and install", body: <>Drop the {code(".ipa")} into Sideloadly, sign in with your Apple ID and hit Start. Your Apple ID is only used to sign the app for your own phone.</> },
  { title: "Trust it on your iPhone", body: <>Go to <b className="text-white/80">Settings › General › VPN &amp; Device Management</b> and trust your Apple ID. With a free Apple ID you'll need to reinstall every 7 days.</> },
]

const android: Step[] = [
  { title: "Download the APK", body: <>On your Android phone, tap {link(APK_URL, "NoBars.apk")} to download the latest version.</> },
  { title: "Install it", body: <>Open the file. If Android asks, allow your browser to install unknown apps, then tap Install.</> },
  { title: "Allow access", body: <>Allow <b className="text-white/80">Nearby devices</b>, <b className="text-white/80">Location</b> and <b className="text-white/80">Notifications</b>. A "mesh is live" notification means it's running.</> },
  { title: "Keep it running", body: <>Some phones close background apps. In NoBars' app info, set battery usage to <b className="text-white/80">Unrestricted</b> so it keeps relaying in your pocket.</> },
]

const mac: Step[] = [
  { title: "Get Xcode 26", body: <>Install Xcode 26 or newer from the Mac App Store and open it once.</> },
  { title: "Add your Apple ID", body: <>Xcode › Settings › Accounts › <b className="text-white/80">+</b>. A free Apple ID works.</> },
  { title: "Run the installer", body: <><span className="mb-2 block">Plug in your iPhone, then in Terminal:</span><span className="flex flex-wrap items-center gap-2">{code(iosCmd)}<CopyButton text={iosCmd} /></span></> },
  { title: "Trust it once", body: <>If asked, turn on <b className="text-white/80">Developer Mode</b>, and trust your Apple ID under Settings › General › VPN &amp; Device Management.</> },
]

const firstRun: Step[] = [
  { title: "Install on 2+ phones", body: "Any mix of iPhones and Android phones. Three or more lets you see multi-hop relaying in action." },
  { title: "Same group code", body: "Open NoBars on each phone, enter a name and the same group code (anything, like fest24)." },
  { title: "Allow access", body: "On iPhone allow Local Network, Bluetooth, Location, Microphone and Notifications. On Android allow Nearby devices, Location and Notifications." },
  { title: "Go offline", body: "Turn off mobile data. Keep Wi-Fi and Bluetooth switched on, no network needed. Your crew shows up in seconds." },
]

function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2">
      {steps.map((s, i) => (
        <li key={s.title} className="reveal rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-mono text-[13px] font-semibold text-white/80">{i + 1}</span>
            <h4 className="text-[16px] font-semibold tracking-tight">{s.title}</h4>
          </div>
          <div className="mt-3 text-[15px] leading-relaxed text-white/55">{s.body}</div>
        </li>
      ))}
    </ol>
  )
}

export function Install() {
  const [tab, setTab] = useState<"claude" | "android" | "pc" | "mac">("claude")
  const version = useLatestVersion()
  return (
    <Section id="install" eyebrow="Install" title="Get it on your phone."
      intro="NoBars isn't in the app stores yet. The easiest way is one prompt to Claude. You can also grab the file yourself: on Android it's one tap, on iPhone a few minutes.">
      <div className="reveal inline-flex rounded-full border border-line bg-surface p-1">
        {([["claude", "With Claude", LuSparkles], ["android", "Android", LuSmartphone], ["pc", "iPhone + Windows", LuMonitorSmartphone], ["mac", "iPhone + Mac", LuLaptop]] as const).map(([k, l, Icon]) => (
          <button key={k} onClick={() => setTab(k)}
            className={cn("flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-medium transition",
              tab === k ? "bg-white text-black" : "text-white/60 hover:text-white")}>
            <Icon className="h-4 w-4" /> {l}
          </button>
        ))}
      </div>
      {tab !== "claude" && tab !== "mac" && <div className="reveal mt-6 flex flex-wrap items-center gap-3">
        <a href={tab === "android" ? APK_URL : IPA_URL}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[15px] font-semibold text-black transition hover:bg-white/90">
          <LuDownload className="h-4 w-4" />
          {tab === "android" ? "Download for Android" : "Download for iPhone"}
        </a>
        <a href={RELEASES} target="_blank" rel="noreferrer" className="text-[14px] text-white/50 transition hover:text-white">
          {version ? `${version} · release notes` : "Release notes"}
        </a>
      </div>}
      <div className="mt-6"><Steps steps={tab === "claude" ? claude : tab === "android" ? android : tab === "pc" ? noMac : mac} /></div>

      <h3 className="reveal mt-12 text-[22px] font-semibold tracking-tight">Then, first run</h3>
      <div className="mt-6"><Steps steps={firstRun} /></div>
    </Section>
  )
}
