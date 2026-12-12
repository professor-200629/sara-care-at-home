# taps one button of Sara's own notification: bash shadetap.sh "Drink water" "Snooze 10 min"
. "$(dirname "$0")/env.sh"; front; U="$W/ui.xml"
dump(){ $A shell uiautomator dump /sdcard/sara-ui.xml >/dev/null 2>&1; $A exec-out cat /sdcard/sara-ui.xml > "$U"; $A shell rm /sdcard/sara-ui.xml; }
$A shell cmd statusbar expand-notifications; sleep 1.5; dump; P=$(node "$D/find.mjs" "$2" "$U")
if [ "$P" = NONE ]; then T=$(node "$D/find.mjs" "$1" "$U"); [ "$T" = NONE ] && { echo "not found"; rm "$U"; $A shell cmd statusbar collapse; exit 1; }; set -- "$1" "$2" $T; $A shell input swipe $3 $4 $3 $(($4+350)) 400; sleep 1; dump; P=$(node "$D/find.mjs" "$2" "$U"); fi
rm "$U"; echo "button at $P"; [ "$P" = NONE ] || $A shell input tap $P; sleep 1; $A shell cmd statusbar collapse
