# read in by every script here. D = this folder, W = his data and films, outside the project on purpose (health data)
export MSYS_NO_PATHCONV=1
A=/c/Users/Balu/AppData/Local/Android/Sdk/platform-tools/adb.exe
D=$(cygpath -m "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"); W=$(cygpath -m "${TEMP:-/tmp}")/sara-phone; mkdir -p "$W"
front(){ $A shell dumpsys window | grep mCurrentFocus | grep -q "launcher\|app.sara.health" || { echo "another app is in front, stopping"; exit 1; }; }
page(){ $A forward tcp:9333 localabstract:webview_devtools_remote_$($A shell pidof app.sara.health | tr -d '\r') >/dev/null; node "$D/cdp.mjs" "$1"; }
