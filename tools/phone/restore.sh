# bash restore.sh <name>: puts the state kept by save.sh back and checks it byte for byte
. "$(dirname "$0")/env.sh"; [ -s "$W/$1.json" ] || { echo "no state with this name"; exit 1; }
$A shell dumpsys window | grep -q "mCurrentFocus.*app.sara.health" || { echo "Sara is not in front, stopping"; exit 1; }
node -e 'const fs=require("fs"),j=fs.readFileSync(process.argv[1],"utf8");JSON.parse(j);fs.writeFileSync(process.argv[2],`const j=${JSON.stringify(j)}; SaraNative.stopListening(); SaraNative.stopSpeaking(); localStorage.setItem("sara.state.v1",j); SaraNative.saveBackup(j); location.reload(); return "written "+j.length`)' "$W/$1.json" "$W/restore.js"
page "$W/restore.js"; rm "$W/restore.js"; sleep 4
$A exec-out run-as app.sara.health cat files/backup.json | cmp - "$W/$1.json" && echo "same as before, letter for letter"
