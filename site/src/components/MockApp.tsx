import { useEffect, useMemo, useRef, useState } from "react"
import { LuSettings, LuNavigation, LuMessageCircle, LuPhone, LuVideo, LuMap, LuRadio, LuSend, LuMapPin, LuCheck, LuSiren, LuCompass, LuChevronLeft } from "react-icons/lu"

export type Tab = "home" | "chat" | "map"
type Msg = { id: number; from: string; text: string; time: string; mine?: boolean; status?: "sending" | "delivered"; system?: boolean }

const ACCENT = "#7a61ff", MINT = "#40e09e", ALERT = "#ff4554"
const now = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
const REPLIES = ["on my way 🏃", "i see the stage lights, you're left of me?", "lol no signal anywhere but this works", "wait by the merch tent", "ok found your pin 📍"]

function Avatar({ name, size = 36, colors }: { name: string; size?: number; colors: [string, string] }) {
  return (
    <div className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-white/20"
      style={{ width: size, height: size, fontSize: size * 0.4, background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }}>
      {name[0]}
    </div>
  )
}
const ARJUN: [string, string] = ["#40e09e", "#128c73"], ZOYA: [string, string] = ["#8c6bff", "#5438db"], KABIR: [string, string] = ["#40b3ff", "#1f66e6"]

function IosStatus() {
  return (
    <div className="relative flex h-[46px] shrink-0 items-center justify-between px-7 pt-1 text-[14px] font-semibold text-white">
      <span>9:41</span>
      <span className="absolute left-1/2 top-[10px] h-[26px] w-[96px] -translate-x-1/2 rounded-full bg-black" />
      <span className="flex items-center gap-1.5 text-[11px]">
        <span className="flex items-end gap-[2px]">{[3, 5, 7, 9].map(h => <i key={h} className="block w-[3px] rounded-sm bg-white/35" style={{ height: h }} />)}</span>
        <span className="rounded-[3px] border border-white/60 px-[3px] py-[1px] text-[8px] leading-none">100</span>
      </span>
    </div>
  )
}

/** A working mini NoBars: radar home, chat with replies, live map. */
export function MockApp({ initial, android }: { initial: Tab; android?: boolean }) {
  const [tab, setTab] = useState<Tab>(initial)
  const [live, setLive] = useState(true)
  const [sos, setSos] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([
    { id: 1, from: "", text: "Kabir joined the mesh", time: "", system: true },
    { id: 2, from: "Kabir", text: "lost you guys near the food stalls", time: "8:22 PM" },
    { id: 3, from: "You", text: "we're at the main stage", time: "8:22 PM", mine: true, status: "delivered" },
    { id: 4, from: "Kabir", text: "no signal at all here lol", time: "8:23 PM" },
  ])
  const [draft, setDraft] = useState("")
  const [typing, setTyping] = useState(false)
  const [dist, setDist] = useState(214)
  const [sharing, setSharing] = useState(true)
  const nextId = useRef(10), replyIdx = useRef(0)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => { list.current?.scrollTo({ top: 1e6, behavior: "smooth" }) }, [msgs, typing, tab])

  // Kabir walks toward you on the map.
  useEffect(() => {
    if (tab !== "map" || !sharing) return
    const id = setInterval(() => setDist(d => (d <= 4 ? 214 : d - 3)), 120)
    return () => clearInterval(id)
  }, [tab, sharing])

  const send = (text: string) => {
    const t = text.trim(); if (!t) return
    const id = nextId.current++
    setMsgs(m => [...m, { id, from: "You", text: t, time: now(), mine: true, status: "sending" }])
    setDraft("")
    setTimeout(() => setMsgs(m => m.map(x => (x.id === id ? { ...x, status: "delivered" } : x))), 900)
    setTimeout(() => setTyping(true), 1400)
    setTimeout(() => {
      setTyping(false)
      setMsgs(m => [...m, { id: nextId.current++, from: "Kabir", text: REPLIES[replyIdx.current++ % REPLIES.length], time: now() }])
    }, 3000)
  }

  const crew = live ? [{ n: "Riya", c: ARJUN, via: false, a: -0.9 }, { n: "Kabir", c: KABIR, via: false, a: 2.1 }, { n: "Zoya", c: ZOYA, via: true, a: 0.5 }] : []

  return (
    <div className="flex h-full w-full flex-col bg-[radial-gradient(120%_60%_at_20%_-5%,rgba(122,97,255,0.30),transparent_60%),linear-gradient(180deg,#0a0a10,#040406)] text-white select-none" style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', sans-serif" }}>
      {android ? <div className="h-[6.4%] shrink-0" /> : <IosStatus />}

      {tab === "home" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-3 [scrollbar-width:none]">
          <div className="flex items-center justify-between pt-1">
            <button className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10"><LuSettings className="h-4 w-4 text-white/70" /></button>
            <span className="text-[13px] font-semibold text-white/50">#fest24</span>
            <button onClick={() => setSos(s => !s)} className="flex h-8 w-8 items-center justify-center rounded-full" style={{ background: sos ? ALERT : "rgba(255,255,255,0.1)" }}>
              <LuNavigation className="h-4 w-4" style={{ color: sos ? "#fff" : ALERT }} />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div><div className="text-[22px] font-bold leading-tight">Arjun</div><div className="text-[12px] text-white/45">🔒 fest24</div></div>
            <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: live ? MINT : "#888" }} />{live ? `${crew.length - 1} nearby` : "Offline"}
            </div>
          </div>
          {/* radar */}
          <div className="relative mx-auto mt-3 aspect-square w-[88%]">
            {[1, 0.75, 0.5, 0.25].map(k => <div key={k} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07]" style={{ width: `${k * 100}%`, height: `${k * 100}%` }} />)}
            {live && <div className="absolute inset-0 animate-[spin_4s_linear_infinite] rounded-full" style={{ background: `conic-gradient(from 0deg, transparent 0 70%, ${ACCENT}55 99%, #fff9 100%)`, mixBlendMode: "plus-lighter" }} />}
            <svg viewBox="-50 -50 100 100" className="absolute inset-0">
              {crew.map(b => { const r = b.via ? 43 : 27; return <line key={b.n} x1="0" y1="0" x2={Math.cos(b.a) * r} y2={Math.sin(b.a) * r} stroke={b.via ? "#fff6" : ACCENT} strokeWidth=".5" strokeDasharray={b.via ? "1.5 2" : undefined} /> })}
            </svg>
            {crew.map(b => { const r = b.via ? 43 : 27; return (
              <button key={b.n} onClick={() => setTab("chat")} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform hover:scale-110"
                style={{ left: `${50 + Math.cos(b.a) * r}%`, top: `${50 + Math.sin(b.a) * r}%` }}>
                <span className="rounded-full p-[2px]" style={{ boxShadow: `0 0 0 1.5px ${b.via ? "#ffffffaa" : MINT}, 0 0 16px ${b.via ? "#fff3" : MINT + "66"}` }}><Avatar name={b.n} size={b.via ? 24 : 30} colors={b.c} /></span>
                <span className="mt-1 text-[9px] font-semibold text-white/75">{b.n}</span>
              </button>) })}
            <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-b from-[#333] to-[#141414] ring-1 ring-white/20">
              <LuRadio className="h-5 w-5" />
            </div>
          </div>
          <div className="text-center">
            <div className="text-[17px] font-semibold">{live ? "3 buddies in reach" : "Mesh is off"}</div>
            <div className="mt-0.5 text-[11px] text-white/45">{live ? "2 nearby · 1 through other phones" : "Go live to join phones around you"}</div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[[live ? "2" : "0", "Nearby"], [live ? "1" : "0", "Via mesh"], [live ? "BT 2" : "0", "Links"]].map(([v, l]) => (
              <div key={l} className="rounded-2xl border border-white/[0.08] bg-white/[0.04] p-2.5"><div className="text-[18px] font-semibold">{v}</div><div className="text-[10px] text-white/45">{l}</div></div>
            ))}
          </div>
          <div className="mt-3 flex justify-around">
            {([[LuMessageCircle, "Chat", () => setTab("chat")], [LuMap, "Map", () => setTab("map")], [LuCompass, "Find", () => setTab("map")], [LuSiren, sos ? "Stop" : "SOS", () => setSos(s => !s)]] as const).map(([I, l, f], i) => (
              <button key={l} onClick={f} className="flex flex-col items-center gap-1">
                <span className="flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-white/10 transition-transform active:scale-90" style={{ background: i === 3 && sos ? ALERT : "rgba(255,255,255,0.07)" }}>
                  <I className="h-[18px] w-[18px]" style={{ color: i === 3 ? (sos ? "#fff" : ALERT) : "#fff" }} />
                </span>
                <span className="text-[10px] text-white/65">{l}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setLive(l => !l)} className="mt-3 w-full rounded-2xl py-3 text-[14px] font-semibold transition-colors"
            style={live ? { background: "rgba(255,255,255,0.06)", color: "#fff" } : { background: "#fff", color: "#000" }}>
            {live ? <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full" style={{ background: MINT }} /> Live · tap to go offline</span> : "Go Live"}
          </button>
          {sos && <div className="mt-2 rounded-xl px-3 py-2 text-center text-[11px] font-semibold" style={{ background: ALERT + "22", color: ALERT }}>SOS on · sharing your location every 5 s</div>}
        </div>
      )}

      {tab === "chat" && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 pb-2.5 pt-1">
            <button onClick={() => setTab("home")}><LuChevronLeft className="h-5 w-5 text-white/60" /></button>
            <div className="flex-1 text-center"><div className="text-[15px] font-semibold">Chat</div><div className="text-[10px] text-white/45">3 in reach · no internet</div></div>
            <button className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10"><LuPhone className="h-3.5 w-3.5" /></button>
            <button className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10"><LuVideo className="h-3.5 w-3.5" /></button>
          </div>
          <div ref={list} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3 [scrollbar-width:none]">
            {msgs.map(m => m.system ? (
              <div key={m.id} className="mx-auto w-fit rounded-full bg-white/[0.06] px-3 py-1 text-[10px] text-white/40">{m.text}</div>
            ) : (
              <div key={m.id} className={`flex items-end gap-2 ${m.mine ? "justify-end" : ""} animate-[fadeUp_.3s_ease-out]`}>
                {!m.mine && <Avatar name={m.from} size={24} colors={KABIR} />}
                <div className={`flex max-w-[75%] flex-col ${m.mine ? "items-end" : "items-start"}`}>
                  {!m.mine && <span className="mb-0.5 ml-1 text-[9px] font-semibold text-white/40">{m.from}</span>}
                  <div className="rounded-[18px] px-3 py-2 text-[13px] leading-snug ring-1"
                    style={m.mine ? { background: `linear-gradient(135deg, ${ACCENT}, #5438e6)`, boxShadow: `0 6px 16px -6px ${ACCENT}`, ["--tw-ring-color" as string]: "rgba(255,255,255,0.18)" } : { background: "rgba(255,255,255,0.08)", ["--tw-ring-color" as string]: "rgba(255,255,255,0.06)" }}>{m.text}</div>
                  <span className="mt-0.5 px-1 text-[9px] text-white/35">
                    {m.mine ? (m.status === "sending" ? "Sending through the mesh…" : <span className="inline-flex items-center gap-1"><LuCheck className="h-2.5 w-2.5" style={{ color: MINT }} /> Delivered · 3 hops</span>) : m.time}
                  </span>
                </div>
              </div>
            ))}
            {typing && <div className="flex items-center gap-2"><Avatar name="Kabir" size={24} colors={KABIR} /><div className="flex gap-1 rounded-full bg-white/[0.08] px-3 py-2.5">{[0, 1, 2].map(i => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/60" style={{ animationDelay: `${i * 0.15}s` }} />)}</div></div>}
          </div>
          <div className="flex gap-1.5 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
            {["Where are you? 👀", "I'm here! Come find me 📍", "On my way!"].map(q => (
              <button key={q} onClick={() => send(q)} className="shrink-0 rounded-full bg-white/[0.07] px-3 py-1.5 text-[11px] text-white/80 ring-1 ring-white/10 hover:bg-white/[0.12]">{q}</button>
            ))}
          </div>
          <form onSubmit={e => { e.preventDefault(); send(draft) }} className="mx-3 mb-2 flex items-center rounded-full bg-white/[0.06] py-1 pl-4 pr-1 ring-1 ring-white/10">
            <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Message the mesh" className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/30" />
            <button className="flex h-8 w-8 items-center justify-center rounded-full transition-colors" style={{ background: draft.trim() ? `linear-gradient(135deg, ${ACCENT}, #5438e6)` : "rgba(255,255,255,0.08)" }}><LuSend className="h-3.5 w-3.5" /></button>
          </form>
        </div>
      )}

      {tab === "map" && <MapTab dist={dist} sharing={sharing} setSharing={setSharing} sos={sos} setSos={setSos} />}

      {/* tab bar */}
      <div className="mx-auto mb-3 mt-1 flex w-[78%] shrink-0 rounded-full bg-white/[0.07] p-1 ring-1 ring-white/10 backdrop-blur">
        {([["home", LuRadio, "Home"], ["chat", LuMessageCircle, "Chat"], ["map", LuMap, "Map"]] as const).map(([k, I, l]) => (
          <button key={k} onClick={() => setTab(k)} className="flex flex-1 flex-col items-center rounded-full py-1.5 transition-colors" style={{ background: tab === k ? "rgba(255,255,255,0.12)" : "transparent" }}>
            <I className="h-4 w-4" style={{ color: tab === k ? "#fff" : "rgba(255,255,255,0.45)" }} />
            <span className="text-[9px]" style={{ color: tab === k ? "#fff" : "rgba(255,255,255,0.45)" }}>{l}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function MapTab({ dist, sharing, setSharing, sos, setSos }: { dist: number; sharing: boolean; setSharing: (f: (b: boolean) => boolean) => void; sos: boolean; setSos: (f: (b: boolean) => boolean) => void }) {
  // Kabir's position eases from far to you as distance shrinks.
  const k = useMemo(() => 1 - (dist - 4) / 210, [dist])
  const kx = 72 - 22 * k, ky = 22 + 42 * k
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <svg viewBox="0 0 100 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <rect width="100" height="160" fill="#2a3442" />
        {[[-10, 40, 120, 110, 9], [-10, 120, 120, 70, 7], [30, -10, 55, 170, 6], [70, -10, 85, 170, 5]].map(([x1, y1, x2, y2, w], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3c4858" strokeWidth={w} />
        ))}
        <rect x="8" y="12" width="20" height="16" rx="2" fill="#34503f" opacity=".7" />
        <rect x="60" y="120" width="30" height="22" rx="2" fill="#34503f" opacity=".7" />
        <text x="18" y="22" fontSize="3" fill="#9fb8a6" textAnchor="middle">Main stage</text>
        <text x="75" y="133" fontSize="3" fill="#9fb8a6" textAnchor="middle">Gate 3</text>
        <path d={`M50 95 Q ${(50 + kx) / 2 + 8} ${(95 + ky) / 2} ${kx} ${ky}`} stroke="#7a61ff" strokeWidth="1" strokeDasharray="2 2" fill="none" />
      </svg>
      {/* Kabir */}
      <div className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center transition-all duration-150" style={{ left: `${kx}%`, top: `${(ky / 160) * 100}%` }}>
        <span className="mb-0.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold">Kabir</span>
        <LuMapPin className="h-6 w-6 fill-[#ff4554] text-white drop-shadow" />
      </div>
      {/* You */}
      <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: "50%", top: `${(95 / 160) * 100}%` }}>
        <span className="absolute -inset-3 animate-ping rounded-full bg-[#4aa8ff]/30" />
        <span className="relative block h-4 w-4 rounded-full border-2 border-white bg-[#4aa8ff] shadow-[0_0_12px_#4aa8ff]" />
      </div>
      <div className="absolute inset-x-0 top-2 flex items-center justify-between px-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 backdrop-blur"><LuNavigation className="h-4 w-4 text-[#9b87ff]" /></span>
        <span className="rounded-full bg-black/50 px-3 py-1 text-[12px] font-semibold backdrop-blur">Live Map</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 backdrop-blur"><LuCompass className="h-4 w-4" /></span>
      </div>
      <div className="absolute inset-x-3 bottom-2 rounded-2xl bg-black/70 p-3 ring-1 ring-white/10 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-white/15">
            <LuNavigation className="h-5 w-5 text-[#9b87ff]" style={{ transform: `rotate(${-30 + k * 40}deg)` }} />
          </div>
          <div className="flex-1">
            <div className="text-[10px] text-white/50">Kabir · {dist <= 6 ? "found!" : "walking to you"}</div>
            <div className="text-[24px] font-bold leading-none tabular-nums">{dist} m</div>
          </div>
          <span className="text-[9px] text-white/40">updated 1 s ago</span>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button onClick={() => setSharing(s => !s)} className="rounded-xl py-2 text-[11px] font-semibold" style={{ background: sharing ? "#7a61ff" : "rgba(255,255,255,0.08)" }}>{sharing ? "Sharing location" : "Share location"}</button>
          <button onClick={() => setSos(s => !s)} className="rounded-xl py-2 text-[11px] font-semibold" style={{ background: sos ? "#ff4554" : "rgba(255,69,84,0.15)", color: sos ? "#fff" : "#ff4554" }}>{sos ? "Stop SOS" : "Send SOS"}</button>
        </div>
      </div>
    </div>
  )
}
