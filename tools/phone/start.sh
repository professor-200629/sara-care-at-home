# bash start.sh <name>: films one fresh start (8 s), prints standstills; film in W
. "$(dirname "$0")/env.sh"; front
$A shell 'input keyevent HOME; sleep 2; am kill app.sara.health; sleep 1; screenrecord --bit-rate 12000000 --time-limit 8 /data/local/tmp/s.mp4 & sleep 4; am start -n app.sara.health/.MainActivity >/dev/null 2>&1; wait'
$A pull /data/local/tmp/s.mp4 "$W/$1.mp4" >/dev/null 2>&1; $A shell rm /data/local/tmp/s.mp4; node "$D/gaps.mjs" "$W/$1.mp4"
