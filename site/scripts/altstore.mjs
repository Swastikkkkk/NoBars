// Writes public/altstore.json: a NoBars source for AltStore and SideStore,
// pointing at the latest GitHub release's iPhone build. Runs before every build.
import { readFileSync, writeFileSync } from "node:fs"

const repo = "Swastikkkkk/NoBars"
const site = "https://swastikkkkk.github.io/NoBars"
let version = readFileSync(new URL("../../VERSION", import.meta.url), "utf8").trim()
let date = new Date().toISOString().slice(0, 10)
let size = 0
let url = `https://github.com/${repo}/releases/latest/download/NoBars-unsigned.ipa`
let notes = "Messages, live location, SOS, voice and video calls with no internet."
try {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}
  const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers })
  if (r.ok) {
    const rel = await r.json()
    const ipa = rel.assets.find(a => a.name === "NoBars-unsigned.ipa")
    if (ipa) { size = ipa.size; url = ipa.browser_download_url }
    version = rel.tag_name.replace(/^v/, "")
    date = rel.published_at.slice(0, 10)
    if (rel.body) notes = rel.body.slice(0, 1500)
  }
} catch { /* offline build: fall back to VERSION */ }

const source = {
  name: "NoBars",
  identifier: "com.swastik.nobars.source",
  subtitle: "Talk with no signal.",
  iconURL: `${site}/icon.png`,
  website: site,
  tintColor: "#7A61FF",
  apps: [{
    name: "NoBars",
    bundleIdentifier: "com.swastik.nobars",
    developerName: "Swastik Dutt",
    subtitle: "Offline mesh chat, location and calls.",
    localizedDescription: "NoBars turns the phones around you into the network. Chat, live location, SOS, voice and video calls over Bluetooth and Wi-Fi, with no internet and no towers.",
    iconURL: `${site}/icon.png`,
    tintColor: "#7A61FF",
    category: "social",
    screenshots: ["home", "chat", "map", "sos"].map(n => `${site}/shots/${n}.webp`),
    versions: [{ version, date, localizedDescription: notes, downloadURL: url, size, minOSVersion: "26.0" }],
    appPermissions: {
      entitlements: ["com.apple.security.application-groups"],
      privacy: {
        NSBluetoothAlwaysUsageDescription: "Finds nearby phones in your group with no internet.",
        NSLocalNetworkUsageDescription: "Talks directly to nearby iPhones over Wi-Fi.",
        NSMicrophoneUsageDescription: "For calls.",
        NSCameraUsageDescription: "For video calls.",
        NSLocationWhenInUseUsageDescription: "Shares your location with your group.",
      },
    },
  }],
  news: [],
}
writeFileSync(new URL("../public/altstore.json", import.meta.url), JSON.stringify(source, null, 2))
console.log(`altstore.json: NoBars ${version}, ${size} bytes`)
