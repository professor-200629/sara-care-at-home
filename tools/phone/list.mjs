// prints only times and kinds of the reminders Sara keeps on the phone, no words
import fs from 'fs'
const x = fs.readFileSync(process.argv[2], 'utf8'), un = t => t.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
for (const m of x.matchAll(/<string name="([^"]+)">([\s\S]*?)<\/string>/g)) { const t = un(m[2]); if (t.startsWith('[') && t.includes('_key')) { const l = JSON.parse(t); console.log(l.length, 'in the list;', l.filter(o => o.kind === 'reminder').map(o => `${o.kind} ${new Date(o.at).toString().slice(0, 21)} alarm=${!!o.alarm}`).join('; '), '| next:', new Date(Math.min(...l.map(o => o.at).filter(a => a > Date.now()))).toString().slice(0, 21)) } }
