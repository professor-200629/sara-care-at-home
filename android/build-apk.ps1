<#
Build the Sara Android app (debug APK) and install it on a connected phone.

  powershell -ExecutionPolicy Bypass -File .\android\build-apk.ps1
  powershell -ExecutionPolicy Bypass -File .\android\build-apk.ps1 -WebDir android\test-page
  powershell -ExecutionPolicy Bypass -File .\android\build-apk.ps1 -SkipWeb

Steps:
  1. npm run build in app\ (skipped with -SkipWeb; -WebDir uses that folder instead and skips npm).
     If the web build fails or app\dist is missing, the script stops (use -WebDir to build with another page).
  2. Copy the web build into android\app\src\main\assets\web.
  3. Gradle assembleDebug with the cached Gradle 9.3.1 (offline; add -Online if a dependency must be downloaded).
  4. adb install -r on every phone that "adb devices" lists as "device" (-NoInstall skips, -Launch opens the app).

Needs Android Studio (its Java and SDK). Works in Windows PowerShell 5.1.
#>
param(
    [switch]$SkipWeb,
    [string]$WebDir = '',
    [switch]$Online,
    [switch]$NoInstall,
    [switch]$Launch
)

$ErrorActionPreference = 'Stop'
$android = $PSScriptRoot
$root = Split-Path $android -Parent
$appDir = Join-Path $root 'app'
$webAssets = Join-Path $android 'app\src\main\assets\web'
$apk = Join-Path $android 'app\build\outputs\apk\debug\app-debug.apk'

function Fail([string]$message) {
    Write-Host ''
    Write-Host "ERROR: $message" -ForegroundColor Red
    exit 1
}

function Step([string]$message) {
    Write-Host ''
    Write-Host "==> $message" -ForegroundColor Cyan
}

# Runs a program, prints its output (stdout and stderr) and returns its exit code. Stderr text from tools like
# Gradle must not stop the script in PowerShell 5.1, so errors are only judged by the exit code.
function Invoke-Native([string]$exe, [string[]]$argList) {
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $exe @argList 2>&1 | ForEach-Object { Write-Host "$_" }
        return $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $old
    }
}

# ---------- Java and Android SDK ----------
$jbr = 'C:\Program Files\Android\Android Studio\jbr'
if (Test-Path (Join-Path $jbr 'bin\java.exe')) {
    $env:JAVA_HOME = $jbr
} elseif (-not $env:JAVA_HOME) {
    Fail 'No Java found. Install Android Studio (its bundled JBR is used) or set JAVA_HOME.'
}
if (-not $env:ANDROID_HOME) {
    $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
    if (Test-Path $sdk) { $env:ANDROID_HOME = $sdk } else { Fail 'No Android SDK found. Install Android Studio or set ANDROID_HOME.' }
}

# ---------- 1. web build ----------
$source = $null
if ($WebDir) {
    foreach ($candidate in @($WebDir, (Join-Path $root $WebDir), (Join-Path (Get-Location).Path $WebDir))) {
        if (Test-Path (Join-Path $candidate 'index.html')) {
            $source = (Resolve-Path $candidate).Path
            break
        }
    }
    if (-not $source) { Fail "-WebDir '$WebDir' has no index.html." }
    Step "Using the web files in $source (npm build skipped)"
} else {
    if (-not $SkipWeb) {
        Step 'Building the web app (npm run build in app\)'
        if (-not (Test-Path (Join-Path $appDir 'package.json'))) {
            Fail "app\package.json not found. Build the shell with another page instead: -WebDir android\test-page"
        }
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { Fail 'npm not found. Install Node.js, or build the shell with another page: -WebDir android\test-page' }
        Push-Location $appDir
        try {
            $code = Invoke-Native $npm.Source @('run', 'build')
        } finally {
            Pop-Location
        }
        if ($code -ne 0) {
            Fail "The web build failed (npm run build exited with $code). Fix it, or build the shell with another page: -WebDir android\test-page"
        }
    }
    $dist = Join-Path $appDir 'dist'
    if (-not (Test-Path (Join-Path $dist 'index.html'))) {
        Fail "app\dist\index.html is missing. Run the web build first, or use -WebDir <folder with index.html> (for example -WebDir android\test-page)."
    }
    $source = (Resolve-Path $dist).Path
}

# ---------- 2. copy into the APK assets ----------
if ((Test-Path $webAssets) -and ((Resolve-Path $webAssets).Path -eq $source)) {
    Fail 'The web folder to copy is the assets folder itself. Point -WebDir at the real web build.'
}
Step "Copying the web files into $webAssets"
if (Test-Path $webAssets) { Remove-Item -Recurse -Force $webAssets }
New-Item -ItemType Directory -Force $webAssets | Out-Null
Copy-Item -Recurse -Force (Join-Path $source '*') $webAssets
$count = @(Get-ChildItem -Recurse -File $webAssets).Count
Write-Host "$count file(s) copied."

# ---------- 3. Gradle ----------
$gradle = Get-ChildItem -Path "$env:USERPROFILE\.gradle\wrapper\dists\gradle-9.3.1-bin\*\gradle-9.3.1\bin\gradle.bat" -ErrorAction SilentlyContinue |
    Select-Object -First 1
if (-not $gradle) { Fail 'Gradle 9.3.1 not found in the Gradle cache. Open the android folder once in Android Studio (online) to download it.' }
$gradleArgs = @('--no-daemon', 'assembleDebug')
if (-not $Online) { $gradleArgs = @('--offline') + $gradleArgs }
Step ("Gradle " + ($gradleArgs -join ' '))
Push-Location $android
try {
    $code = Invoke-Native $gradle.FullName $gradleArgs
} finally {
    Pop-Location
}
if ($code -ne 0) {
    if ($Online) { Fail "Gradle failed (exit $code)." }
    Fail "Gradle failed (exit $code). If it says a dependency is missing from the offline cache, run again with -Online."
}
if (-not (Test-Path $apk)) { Fail "Gradle finished but $apk is missing." }
Write-Host "APK: $apk"

# ---------- 4. install ----------
if ($NoInstall) {
    Write-Host 'Install skipped (-NoInstall).'
    exit 0
}
$adb = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
if (-not (Test-Path $adb)) {
    $cmd = Get-Command adb -ErrorAction SilentlyContinue
    $adb = if ($cmd) { $cmd.Source } else { $null }
}
if (-not $adb) {
    Write-Host 'adb not found: install skipped.' -ForegroundColor Yellow
    exit 0
}
$old = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$lines = @(& $adb devices 2>&1 | ForEach-Object { "$_" })
$ErrorActionPreference = $old
$ready = @()
foreach ($line in $lines) {
    if ($line -match '^(\S+)\s+device$') { $ready += $Matches[1] }
    elseif ($line -match '^(\S+)\s+unauthorized$') {
        Write-Host "Phone $($Matches[1]) is 'unauthorized': unlock it, tap Allow on the USB debugging prompt, then run again." -ForegroundColor Yellow
    } elseif ($line -match '^(\S+)\s+offline$') {
        Write-Host "Phone $($Matches[1]) is 'offline': unplug and plug the cable back in." -ForegroundColor Yellow
    }
}
if ($ready.Count -eq 0) {
    Write-Host 'No phone ready ("adb devices" lists none as "device"): install skipped.' -ForegroundColor Yellow
    exit 0
}
$failed = $false
foreach ($serial in $ready) {
    Step "Installing on $serial"
    $code = Invoke-Native $adb @('-s', $serial, 'install', '-r', $apk)
    if ($code -ne 0) {
        Write-Host "Install on $serial failed (exit $code)." -ForegroundColor Red
        $failed = $true
    } elseif ($Launch) {
        $null = Invoke-Native $adb @('-s', $serial, 'shell', 'am', 'start', '-n', 'app.sara.health/.MainActivity')
    }
}
if ($failed) { exit 1 }
Write-Host ''
Write-Host 'Done.' -ForegroundColor Green
