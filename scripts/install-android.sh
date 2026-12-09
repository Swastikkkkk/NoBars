#!/usr/bin/env bash
# Installs the latest NoBars on every Android phone plugged into this computer.
#   curl -fsSL https://raw.githubusercontent.com/Swastikkkkk/NoBars/main/scripts/install-android.sh | bash
# Needs: macOS or Linux, a USB cable, and USB debugging on the phone.
set -euo pipefail

main() {
APK_URL="https://github.com/Swastikkkkk/NoBars/releases/latest/download/NoBars.apk"
PKG="app.nobars.android"
HOME_DIR="$HOME/.nobars"

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31mError: %s\033[0m\n' "$*" >&2; exit 1; }

mkdir -p "$HOME_DIR"

# 1. adb: use the one on PATH, otherwise fetch Google's platform-tools into ~/.nobars
ADB="$(command -v adb || true)"
if [[ -z "$ADB" ]]; then
  case "$(uname -s)" in
    Darwin) os=darwin ;;
    Linux) os=linux ;;
    *) die "Unsupported OS. On Windows run scripts/install-android.ps1 instead." ;;
  esac
  say "1/4 Downloading Android platform-tools (adb)"
  curl -fsSL -o "$HOME_DIR/platform-tools.zip" "https://dl.google.com/android/repository/platform-tools-latest-$os.zip"
  unzip -qo "$HOME_DIR/platform-tools.zip" -d "$HOME_DIR"
  ADB="$HOME_DIR/platform-tools/adb"
else
  say "1/4 Using adb at $ADB"
fi

# 2. Latest release APK
say "2/4 Downloading the latest NoBars APK"
curl -fL --progress-bar -o "$HOME_DIR/NoBars.apk" "$APK_URL" || die "Couldn't download $APK_URL"

# 3. Wait for phones
say "3/4 Looking for phones"
"$ADB" start-server >/dev/null 2>&1 || true
devices=()
for _ in $(seq 1 60); do
  devices=()
  while read -r serial state; do
    [[ "$state" == "device" ]] && devices+=("$serial")
  done < <("$ADB" devices | tail -n +2 | awk 'NF==2')
  (( ${#devices[@]} > 0 )) && break
  if "$ADB" devices | grep -q unauthorized; then
    echo "  Tap \"Allow\" on the USB debugging prompt on your phone..."
  else
    echo "  Plug in your phone with USB debugging on (Settings > About phone > tap Build number 7 times > Developer options > USB debugging)..."
  fi
  sleep 3
done
(( ${#devices[@]} > 0 )) || die "No phone found. Plug it in, turn on USB debugging, and run this again."

# 4. Install on each phone, granting permissions so there are no prompts
say "4/4 Installing"
for d in "${devices[@]}"; do
  name="$("$ADB" -s "$d" shell getprop ro.product.model 2>/dev/null | tr -d '\r')"
  echo "  -> ${name:-$d}"
  if ! out="$("$ADB" -s "$d" install -r -g "$HOME_DIR/NoBars.apk" 2>&1)"; then
    if grep -q INSTALL_FAILED_UPDATE_INCOMPATIBLE <<<"$out"; then
      echo "     An older NoBars signed with a different key is installed. Replacing it (its chat history is lost)."
      "$ADB" -s "$d" uninstall "$PKG" >/dev/null
      "$ADB" -s "$d" install -g "$HOME_DIR/NoBars.apk" >/dev/null || die "Install failed on ${name:-$d}"
    else
      echo "$out"; die "Install failed on ${name:-$d}"
    fi
  fi
  "$ADB" -s "$d" shell am start -n "$PKG/.MainActivity" >/dev/null 2>&1 || true
done

say "Done. NoBars is open on ${#devices[@]} phone(s). Pick a name and the same group code on every phone."
}

main "$@"
