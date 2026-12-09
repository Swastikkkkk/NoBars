export const REPO = "https://github.com/Swastikkkkk/NoBars"
export const RELEASES = `${REPO}/releases/latest`
/** Always the newest release's files, so links never go stale. */
export const APK_URL = `${RELEASES}/download/NoBars.apk`
export const IPA_URL = `${RELEASES}/download/NoBars-unsigned.ipa`
export const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`
export const RAW = "https://raw.githubusercontent.com/Swastikkkkk/NoBars/main"
export const INSTALL_DOC = `${REPO}/blob/main/INSTALL.md`

/** Paste into Claude Code with the phone plugged in. */
export const CLAUDE_PROMPT =
  `Install the NoBars app on my phone. Follow ${RAW}/INSTALL.md step by step: work out whether my phone is Android or iPhone and what computer this is, run the matching installer, and only ask me to do the things you can't do yourself.`

export const INSTALLERS = [
  { id: "android-unix", phone: "Android", from: "Mac or Linux", cmd: `curl -fsSL ${RAW}/scripts/install-android.sh | bash` },
  { id: "android-win", phone: "Android", from: "Windows", cmd: `irm ${RAW}/scripts/install-android.ps1 | iex` },
  { id: "ios-mac", phone: "iPhone", from: "Mac with Xcode", cmd: `curl -fsSL ${RAW}/scripts/install-ios.sh | bash` },
] as const
