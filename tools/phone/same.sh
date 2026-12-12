# bash same.sh <name>: is his state still the one kept by save.sh?
. "$(dirname "$0")/env.sh"; $A exec-out run-as app.sara.health cat files/backup.json | cmp - "$W/$1.json" && echo "same, letter for letter"
