# adds one test alarm next to his own reminders, only in Android's list: his saved data is not touched. bash inject.sh <seconds> <title> [lang]
. "$(dirname "$0")/env.sh"
$A exec-out run-as app.sara.health cat shared_prefs/sara.xml > "$W/sara.xml"
SECS=$1 TITLE="$2" L="${3:-en}" node -e '
const fs=require("fs");const x=fs.readFileSync(process.argv[1]+"/sara.xml","utf8");
const un=t=>t.replace(/&quot;/g,"\"").replace(/&apos;/g,"\u0027").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n)).replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&");
let list=null;for(const m of x.matchAll(/<string name="([^"]+)">([\s\S]*?)<\/string>/g)){const t=un(m[2]);if(t.startsWith("[")&&t.includes("_key")){list=JSON.parse(t);console.log("list in",m[1],list.length)}}
list=(list||[]).filter(o=>o.id!=="own:test").map(({_at,_key,...o})=>o);
const te=process.env.L==="te";
const test={id:"own:test",kind:"reminder",title:process.env.TITLE,body:te?"మీరు గుర్తు చేయమన్నారు":"You asked Sara to remind you",spoken:process.env.TITLE,lang:process.env.L,alarm:true};
fs.writeFileSync(process.argv[1]+"/inject.js",`const l=${JSON.stringify(list)};const t=${JSON.stringify(test)};${process.env.SECS>0?`t.at=Date.now()+${process.env.SECS}*1000;l.push(t);`:""} return {sent:l.length,ok:SaraNative.syncReminders(JSON.stringify(l))}`)' "$W"
rm "$W/sara.xml"; page "$W/inject.js"; rm "$W/inject.js"
