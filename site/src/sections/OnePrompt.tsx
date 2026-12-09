import { LuSparkles, LuUsb, LuDownload, LuSmartphone, LuCircleCheck, LuBookOpen } from "react-icons/lu"
import { Section } from "@/components/Section"
import { CopyButton } from "@/components/CopyButton"
import TextType from "@/components/TextType"
import { CLAUDE_PROMPT, INSTALLERS, INSTALL_DOC, APK_URL, IPA_URL } from "@/lib/site"

const steps = [
  { icon: LuUsb, title: "Plug in your phone", body: "Android or iPhone, one or several at once." },
  { icon: LuSparkles, title: "Paste the prompt", body: "Into Claude Code, or Claude with computer access." },
  { icon: LuDownload, title: "Claude installs it", body: "Gets the right build for your phone and computer." },
  { icon: LuCircleCheck, title: "Tap once if asked", body: "Like Trust or Allow. NoBars opens, ready to go." },
]

export function OnePrompt() {
  return (
    <Section id="install" eyebrow="Install in one prompt" title="Paste one line. Claude does the rest."
      intro="No hunting for files or settings. Plug your phone in, give Claude this prompt, and it installs NoBars on Android or iPhone, from Mac, Windows or Linux.">
      <div className="reveal overflow-hidden rounded-3xl border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="ml-3 text-[13px] text-white/45">Prompt for Claude</span>
          </div>
          <CopyButton text={CLAUDE_PROMPT} label="Copy prompt" className="bg-white text-black hover:bg-white/90 hover:text-black border-transparent" />
        </div>
        <div className="min-h-[148px] break-words px-5 py-6 font-mono text-[14px] leading-relaxed text-white/85 sm:px-7 sm:text-[15px]">
          <TextType text={CLAUDE_PROMPT} typingSpeed={14} initialDelay={200} loop={false} startOnVisible
            showCursor cursorCharacter="▍" cursorClassName="text-white/50" />
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <div key={s.title} className="reveal rounded-2xl border border-line bg-surface/70 p-5">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[12px] text-white/35">0{i + 1}</span>
              <s.icon className="h-4 w-4 text-white/70" />
            </div>
            <div className="mt-3 text-[15px] font-semibold tracking-tight">{s.title}</div>
            <div className="mt-1 text-[14px] leading-relaxed text-white/50">{s.body}</div>
          </div>
        ))}
      </div>

      <h3 className="reveal mt-12 text-[20px] font-semibold tracking-tight">Prefer a terminal? One line each.</h3>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3">
        {INSTALLERS.map(i => (
          <div key={i.id} className="reveal flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface/70 p-4 sm:flex-row sm:items-center">
            <div className="flex shrink-0 items-center gap-2 sm:w-56">
              <LuSmartphone className="h-4 w-4 text-white/60" />
              <span className="text-[14px] font-medium">{i.phone}</span>
              <span className="text-[13px] text-white/40">from {i.from}</span>
            </div>
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-xl bg-black/40 px-3 py-2.5 font-mono text-[13px] text-white/80">{i.cmd}</code>
            <CopyButton text={i.cmd} className="self-start sm:self-auto" />
          </div>
        ))}
      </div>
      <a href={INSTALL_DOC} target="_blank" rel="noreferrer"
        className="reveal mt-5 inline-flex items-center gap-2 text-[14px] text-white/55 transition hover:text-white">
        <LuBookOpen className="h-4 w-4" /> Full install guide, including iPhone from Windows
      </a>
      <div className="reveal mt-6 flex flex-wrap gap-3">
        <a href={APK_URL} className="rounded-full border border-white/12 px-4 py-2 text-[14px] text-white/75 transition hover:bg-white/5 hover:text-white">Download for Android (APK)</a>
        <a href={IPA_URL} className="rounded-full border border-white/12 px-4 py-2 text-[14px] text-white/75 transition hover:bg-white/5 hover:text-white">Download iPhone IPA</a>
      </div>
    </Section>
  )
}
