import { readFileSync } from 'node:fs'
const nodes = [...readFileSync(process.argv[3], 'utf8').matchAll(/<node [^>]*>/g)].map((m) => m[0])
const hit = nodes.find((n) => n.includes(`text="${process.argv[2]}"`) || n.includes(`content-desc="${process.argv[2]}"`))
if (!hit) console.log('NONE'); else { const b = hit.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number); console.log((b[0] + b[2]) / 2 | 0, (b[1] + b[3]) / 2 | 0) }
