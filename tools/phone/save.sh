# bash save.sh <name>: keeps his state before a test. Prints the size only
. "$(dirname "$0")/env.sh"; [ -n "$1" ] && [ ! -e "$W/$1.json" ] || { echo "give a new name"; exit 1; }
$A exec-out run-as app.sara.health cat files/backup.json > "$W/$1.json"
node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log({chat:p.chat.length,meds:p.medicines.length,plans:p.plans.length,mode:p.settings.emergencyMode})' "$W/$1.json"
