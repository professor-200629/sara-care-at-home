# opens Sara (only when she or the home screen is in front) and hooks the page. Always: bash open.sh || exit 1
. "$(dirname "$0")/env.sh"; front
$A shell am start -n app.sara.health/.MainActivity >/dev/null; sleep 4; page "$D/hook.js"
