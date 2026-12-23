#!/usr/bin/env bash
# NoBars must work with Wi-Fi and mobile data off. This fails the build if app
# code starts depending on the internet: network clients, web URLs, or the
# Android INTERNET permission. (NWPathMonitor is allowed: it only tells the map
# whether street tiles can load.)
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0
check() { # label, grep -E pattern, paths...
  local label=$1 pattern=$2; shift 2
  local hits
  hits=$(grep -rnE --include='*.swift' --include='*.kt' "$pattern" "$@" | grep -vE '^\S+:[0-9]+:\s*(//|\*|/\*)' || true)
  if [ -n "$hits" ]; then echo "FAIL  $label"; echo "$hits"; fail=1; else echo "PASS  $label"; fi
}
check "no network clients (iOS)" 'URLSession|URLRequest|NSURLConnection|WKWebView|SFSafariViewController' NoBars Widget
check "no network clients (Android)" 'HttpURLConnection|OkHttp|Retrofit|java\.net\.URL\(|WebView|Volley' android/app/src/main android/core/src/main
check "no web addresses in app code" '"https?://' NoBars Widget android/app/src/main/kotlin android/core/src/main
if grep -q 'android.permission.INTERNET' android/app/src/main/AndroidManifest.xml; then
  echo "FAIL  Android asks for INTERNET"; fail=1
else
  echo "PASS  Android doesn't ask for INTERNET"
fi
exit $fail
