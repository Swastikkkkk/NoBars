#!/usr/bin/env bash
# Builds NoBars from source and installs it on an iPhone connected to this Mac.
#   curl -fsSL https://raw.githubusercontent.com/Swastikkkkk/NoBars/main/scripts/install-ios.sh | bash
# Needs: a Mac with Xcode 26+, signed in to Xcode with any Apple ID (free works),
# and the iPhone plugged in (or paired over Wi-Fi) with Developer Mode on.
# Optional: NOBARS_TEAM=<team id>  NOBARS_BUNDLE_ID=<bundle id>  NOBARS_DIR=<checkout dir>
set -euo pipefail

main() {
REPO="https://github.com/Swastikkkkk/NoBars.git"
DIR="${NOBARS_DIR:-$HOME/NoBars}"

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31mError: %s\033[0m\n' "$*" >&2; exit 1; }

[[ "$(uname -s)" == "Darwin" ]] || die "Building for iPhone needs a Mac. On Windows, install the IPA with Sideloadly (see INSTALL.md)."
xcodebuild -version >/dev/null 2>&1 || die "Install Xcode from the App Store, open it once to finish setup, then run this again."
XCV="$(xcodebuild -version | awk 'NR==1{print $2}')"
(( ${XCV%%.*} >= 26 )) || die "Xcode $XCV is too old. NoBars needs Xcode 26 or newer."

say "1/5 Getting the code"
if [[ -d "$DIR/.git" ]]; then git -C "$DIR" pull -q --ff-only || true
else git clone -q --depth 1 "$REPO" "$DIR"; fi
cd "$DIR"
mkdir -p build

say "2/5 Finding your iPhone"
UDID=""; NAME=""; DEVMODE=""
for _ in $(seq 1 40); do
  xcrun devicectl list devices --json-output build/devices.json >/dev/null 2>&1 || true
  found="$(python3 - <<'PY' 2>/dev/null || true
import json
try:
    devs = json.load(open("build/devices.json"))["result"]["devices"]
except Exception:
    devs = []
for d in devs:
    hw, dp, cp = d.get("hardwareProperties", {}), d.get("deviceProperties", {}), d.get("connectionProperties", {})
    if hw.get("platform") == "iOS" and hw.get("reality") != "virtual" and cp.get("pairingState") == "paired":
        print(hw.get("udid", ""), dp.get("developerModeStatus", "unknown"), dp.get("name", "iPhone"))
        break
PY
)"
  read -r UDID DEVMODE NAME <<<"$found" || true
  [[ -n "$UDID" ]] && break
  echo "  Plug in your iPhone, unlock it and tap \"Trust This Computer\"..."
  sleep 3
done
[[ -n "$UDID" ]] || die "No paired iPhone found. Plug it in, unlock it, tap Trust, then run this again."
echo "  Found $NAME"
if [[ "$DEVMODE" == "disabled" ]]; then
  die "Turn on Developer Mode on $NAME: Settings > Privacy & Security > Developer Mode, restart, then run this again."
fi

say "3/5 Picking your signing team"
TEAM="${NOBARS_TEAM:-}"
if [[ -z "$TEAM" ]]; then
  # The OU of your Apple Development certificate is your team id.
  TEAM="$(security find-certificate -a -c "Apple Development" -p 2>/dev/null \
    | openssl x509 -noout -subject 2>/dev/null | sed -n 's/.*OU *= *\([A-Z0-9]\{10\}\).*/\1/p' | head -1)"
fi
if [[ -z "$TEAM" ]]; then
  TEAM="$(defaults export com.apple.dt.Xcode - 2>/dev/null | plutil -convert json -o - - 2>/dev/null | python3 -c '
import json,sys
d=json.load(sys.stdin).get("IDEProvisioningTeamByIdentifier",{})
for teams in d.values():
    for t in teams:
        print(t.get("teamID","")); raise SystemExit' 2>/dev/null || true)"
fi
[[ -n "$TEAM" ]] || die "Open Xcode > Settings > Accounts, add your Apple ID (a free one works), then run this again."
if [[ "$TEAM" == "S24C36F984" ]]; then DEFAULT_ID="com.swastik.nobars"; else DEFAULT_ID="app.nobars.$(tr 'A-Z' 'a-z' <<<"$TEAM")"; fi
BUNDLE="${NOBARS_BUNDLE_ID:-$DEFAULT_ID}"
echo "  Team $TEAM, app id $BUNDLE"

say "4/5 Building (the first build takes a few minutes)"
build() {
  xcodebuild -project NoBars.xcodeproj -scheme NoBars -configuration Release \
    -destination "id=$UDID" -derivedDataPath build/dd \
    -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
    DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Automatic NOBARS_BUNDLE_ID="$BUNDLE" "$@" \
    build > build/xcodebuild.log 2>&1
}
if ! build; then
  if grep -qiE "app group|application-groups|personal development team" build/xcodebuild.log; then
    echo "  Your Apple ID can't use App Groups. Building without widget data sharing."
    build CODE_SIGN_ENTITLEMENTS=Config/NoAppGroup.entitlements || {
      grep -E "error:" build/xcodebuild.log | head -15; die "Build failed. Full log: $DIR/build/xcodebuild.log"; }
  else
    grep -E "error:" build/xcodebuild.log | head -15
    die "Build failed. Full log: $DIR/build/xcodebuild.log"
  fi
fi
APP="build/dd/Build/Products/Release-iphoneos/NoBars.app"
[[ -d "$APP" ]] || die "Build finished but $APP is missing."

say "5/5 Installing on $NAME"
xcrun devicectl device install app --device "$UDID" "$APP" > build/install.log 2>&1 \
  || { cat build/install.log; die "Install failed."; }
if ! xcrun devicectl device process launch --device "$UDID" "$BUNDLE" > build/launch.log 2>&1; then
  say "Installed. One step on the phone: Settings > General > VPN & Device Management > tap your Apple ID > Trust. Then open NoBars."
  exit 0
fi
say "Done. NoBars is open on $NAME. Pick a name and the same group code on every phone."
echo "Free Apple IDs: the app runs for 7 days, then run this script again to refresh it."
}

main "$@"
