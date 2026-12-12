# a true fresh start without losing reminders (never force-stop)
. "$(dirname "$0")/env.sh"; front; $A shell 'input keyevent HOME; sleep 2; am kill app.sara.health; sleep 1; am start -n app.sara.health/.MainActivity >/dev/null 2>&1; sleep 4'; $A forward --remove-all
