# Installs the latest NoBars on every Android phone plugged into this Windows PC.
#   irm https://raw.githubusercontent.com/Swastikkkkk/NoBars/main/scripts/install-android.ps1 | iex
# Needs: a USB cable and USB debugging on the phone.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$ApkUrl = "https://github.com/Swastikkkkk/NoBars/releases/latest/download/NoBars.apk"
$Pkg = "app.nobars.android"
$Dir = Join-Path $env:USERPROFILE ".nobars"
New-Item -ItemType Directory -Force -Path $Dir | Out-Null

function Say($t) { Write-Host "`n$t" -ForegroundColor White }
function Die($t) { Write-Host "`nError: $t" -ForegroundColor Red; exit 1 }

# 1. adb
$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($adbCmd) { $Adb = $adbCmd.Source; Say "1/4 Using adb at $Adb" }
else {
  Say "1/4 Downloading Android platform-tools (adb)"
  $zip = Join-Path $Dir "platform-tools.zip"
  Invoke-WebRequest "https://dl.google.com/android/repository/platform-tools-latest-windows.zip" -OutFile $zip
  Expand-Archive $zip -DestinationPath $Dir -Force
  $Adb = Join-Path $Dir "platform-tools\adb.exe"
}

# 2. APK
Say "2/4 Downloading the latest NoBars APK"
$Apk = Join-Path $Dir "NoBars.apk"
try { Invoke-WebRequest $ApkUrl -OutFile $Apk } catch { Die "Couldn't download $ApkUrl" }

# 3. Phones
Say "3/4 Looking for phones"
& $Adb start-server | Out-Null
$devices = @()
for ($i = 0; $i -lt 60; $i++) {
  $lines = (& $Adb devices) | Select-Object -Skip 1 | Where-Object { $_ -match "\S+\s+\S+" }
  $devices = @($lines | Where-Object { $_ -match "\sdevice$" } | ForEach-Object { ($_ -split "\s+")[0] })
  if ($devices.Count -gt 0) { break }
  if ($lines -match "unauthorized") { Write-Host '  Tap "Allow" on the USB debugging prompt on your phone...' }
  else { Write-Host "  Plug in your phone with USB debugging on (Settings > About phone > tap Build number 7 times > Developer options > USB debugging)..." }
  Start-Sleep -Seconds 3
}
if ($devices.Count -eq 0) { Die "No phone found. Plug it in, turn on USB debugging, and run this again." }

# 4. Install
Say "4/4 Installing"
foreach ($d in $devices) {
  $name = (& $Adb -s $d shell getprop ro.product.model).Trim()
  Write-Host "  -> $name"
  $out = (& $Adb -s $d install -r -g $Apk 2>&1) | Out-String
  if ($out -notmatch "Success") {
    if ($out -match "INSTALL_FAILED_UPDATE_INCOMPATIBLE") {
      Write-Host "     An older NoBars signed with a different key is installed. Replacing it (its chat history is lost)."
      & $Adb -s $d uninstall $Pkg | Out-Null
      $out = (& $Adb -s $d install -g $Apk 2>&1) | Out-String
      if ($out -notmatch "Success") { Die "Install failed on ${name}: $out" }
    } else { Die "Install failed on ${name}: $out" }
  }
  & $Adb -s $d shell am start -n "$Pkg/.MainActivity" | Out-Null
}
Say "Done. NoBars is open on $($devices.Count) phone(s). Pick a name and the same group code on every phone."
