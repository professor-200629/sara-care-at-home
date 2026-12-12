// node gaps.mjs film.mp4: groups of moving pictures and the gaps inside them
import { execFileSync } from 'child_process'
const t = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', process.argv[2]]).toString().split(/[\r\n,]+/).map(Number).filter(Boolean)
console.log('pictures', t.length, 'from', t[0], 'to', t.at(-1)); const g = []
for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] > .03) g.push(`${t[i - 1].toFixed(2)}:+${Math.round((t[i] - t[i - 1]) * 1000)}`)
console.log('gaps over 30 ms:', g.join(' '))
for (let s = 0; s < t.at(-1); s++) process.stdout.write(`${s}s:${t.filter(x => x >= s && x < s + 1).length} `); console.log()
