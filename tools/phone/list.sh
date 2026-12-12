# prints times and kinds of the reminders Sara keeps, no words
. "$(dirname "$0")/env.sh"; $A exec-out run-as app.sara.health cat shared_prefs/sara.xml > "$W/sara.xml"; node "$D/list.mjs" "$W/sara.xml"; rm "$W/sara.xml"
