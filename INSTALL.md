# Install NoBars

NoBars runs on **Android 10+** and **iPhone (iOS 26+)**. You need at least two phones, in any mix.

## The easy way: one prompt to Claude

Open Claude Code (or Claude with access to your computer), plug your phone in with a cable, and paste:

```
Install the NoBars app on my phone. Follow https://raw.githubusercontent.com/Swastikkkkk/NoBars/main/INSTALL.md step by step: work out whether my phone is Android or iPhone and what computer this is, run the matching installer, and only ask me to do the things you can't do yourself.
```

Claude reads this file, picks the right installer below, runs it, and tells you the one or two taps that have to happen on the phone.

## Do it yourself

| Your phone | Your computer | Run this |
|---|---|---|
| Android | none, just the phone | Open [NoBars.apk](https://github.com/Swastikkkkk/NoBars/releases/latest/download/NoBars.apk) on the phone, allow installs from your browser, tap Install |
| Android | none, auto updates | In [Obtainium](https://obtainium.imranr.dev), add `https://github.com/Swastikkkkk/NoBars`. It installs NoBars and updates it on every release |
| iPhone | none after the first setup | With [AltStore](https://altstore.io) or SideStore on the phone, add the source `https://swastikkkkk.github.io/NoBars/altstore.json` and tap Install. It renews and updates by itself |
| Android | Mac or Linux | `curl -fsSL https://raw.githubusercontent.com/Swastikkkkk/NoBars/main/scripts/install-android.sh \| bash` |
| Android | Windows | `irm https://raw.githubusercontent.com/Swastikkkkk/NoBars/main/scripts/install-android.ps1 \| iex` (PowerShell) |
| iPhone | Mac | `curl -fsSL https://raw.githubusercontent.com/Swastikkkkk/NoBars/main/scripts/install-ios.sh \| bash` |
| iPhone | Windows | [Sideloadly](#iphone-from-windows-sideloadly) with the [IPA](https://github.com/Swastikkkkk/NoBars/releases/latest/download/NoBars-unsigned.ipa) |

The Android installers download `adb` if you don't have it, install on **every** plugged-in phone at once, grant the app's permissions so there are no prompts, and open it.

The iPhone installer clones the repo, finds your phone and your Apple ID team, builds with a bundle id unique to you, installs and opens the app. A free Apple ID works.

### Android: turn on USB debugging (once)

Settings > About phone > tap **Build number** 7 times > back to Settings > Developer options > **USB debugging** on. Plug in and tap **Allow** on the phone.

### iPhone from a Mac (once)

1. Install **Xcode 26** or newer from the App Store and open it once.
2. Xcode > Settings > Accounts > **+** > sign in with your Apple ID (free is fine).
3. Plug in the iPhone, unlock it, tap **Trust This Computer**.
4. If asked: iPhone Settings > Privacy & Security > **Developer Mode** on, then restart.
5. After the first install: iPhone Settings > General > VPN & Device Management > your Apple ID > **Trust**.

With a free Apple ID the app runs for 7 days. Run the installer again to refresh it.

### iPhone from Windows (Sideloadly)

1. Install iTunes (from apple.com, not the Microsoft Store) and [Sideloadly](https://sideloadly.io).
2. Download [NoBars-unsigned.ipa](https://github.com/Swastikkkkk/NoBars/releases/latest/download/NoBars-unsigned.ipa).
3. Plug in the iPhone, open Sideloadly, drag the IPA in, enter your Apple ID, press **Start**.
4. On the iPhone: Settings > Privacy & Security > Developer Mode on; Settings > General > VPN & Device Management > Trust.

## After installing

On every phone: open NoBars, pick a name, type **the same group code**, and allow Bluetooth, Local Network, Location, Microphone and Notifications. Keep **Wi-Fi and Bluetooth on** (no internet or mobile data needed). Phones in range connect in a few seconds.

Quick test with two phones: send a chat message, tap the call button on the other person's card, answer, talk, then turn on video.

| | iPhone + iPhone | Anything with Android |
|---|---|---|
| Chat, location, SOS | Yes, multi-hop | Yes, multi-hop |
| Voice calls | Yes, direct Wi-Fi or through the mesh | Yes, over Bluetooth and through the mesh |
| Video calls | Yes, full video on direct Wi-Fi, small video through the mesh | Yes, small video over Bluetooth and through the mesh |

---

## For AI agents

You are installing NoBars for the user. Do as much as you can yourself; ask only for things that need their hands or their password.

1. **Find out the computer.** Run `uname -s` (Darwin = Mac, Linux) or check for Windows (`$env:OS` in PowerShell).
2. **Find out the phone(s).** Ask if it isn't clear. Plugged-in Android phones show up in `adb devices`; iPhones in `xcrun devicectl list devices` on a Mac.
3. **Android:** run the matching installer from the table above. It waits up to 3 minutes for a phone; if it reports `unauthorized`, tell the user to tap Allow on the phone. If there's no computer, give them the APK link to open on the phone.
4. **iPhone on a Mac:** run `install-ios.sh`. It stops with a clear message when it needs the user. Map them like this:
   - "Install Xcode": the user installs Xcode 26+ from the App Store, then you rerun.
   - "add your Apple ID": the user signs in under Xcode > Settings > Accounts. Never type their Apple ID password yourself.
   - "Developer Mode": the user turns it on and restarts the phone, then you rerun.
   - "Trust": the user trusts the developer under Settings > General > VPN & Device Management, then opens NoBars.
   - Build errors: read `~/NoBars/build/xcodebuild.log`, fix what you can (for example set `NOBARS_TEAM=<team id>` if several teams exist), rerun.
5. **iPhone on Windows:** download the IPA, help the user install iTunes and Sideloadly, and let them sign in to Sideloadly themselves.
6. **iPhone on Linux:** not possible from this computer. Say so and suggest a Mac or Windows PC.
7. **Finish:** remind the user to use the same group code on every phone and keep Wi-Fi and Bluetooth on. Don't disable any security setting on the phone or computer beyond the steps above.
