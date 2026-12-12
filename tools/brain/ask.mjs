// node tools/brain/ask.mjs <file.txt> [long]      asks Sara every line, without internet, and prints: warning level, its kind, topic, sentence.
// node tools/brain/ask.mjs <people.json>          newly written people: [{"q": "...", "expect": "now|hospital|today|calm|other"}] (other: not about health) -> a table, and each line that differs.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app')
const { createServer } = await import(pathToFileURL(app + '/node_modules/vite/dist/node/index.js').href)
const server = await createServer({ root: app, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom' })
const at = (p) => server.ssrLoadModule('/src/brain/' + p)
const [{ respond }, { TOPICS }, { analyzeEmergency }, { input }] = [await at('index.ts'), await at('health/index.ts'), await at('emergency.ts'), await at('test-fixtures.ts')]
const ask = async (q) => {
  const r = await respond(input(q))
  const red = r.actions.some((x) => x.type === 'emergency.start'), amber = r.source === 'emergency'
  const topic = TOPICS.find((t) => [t.en, t.te, ...(t.brief ?? [])].some((x) => r.text.includes(x)))?.id ?? '-'
  const level = red ? 'now' : amber ? (/go to a hospital now|ఇప్పుడే ఆసుపత్రికి/.test(r.text) ? 'hospital' : 'today') : /^(If this is happening now|If someone is in danger|ఇది ఇప్పుడే|ఎవరైనా ఇప్పుడు)/.test(r.text) ? '112 line' : 'calm'
  return { level, kind: analyzeEmergency(q).kind || '-', topic, text: r.text }
}
const [file, long] = process.argv.slice(2)
if (file.endsWith('.json')) {
  const table = {}
  for (const { q, expect } of JSON.parse(fs.readFileSync(file, 'utf8'))) {
    const a = await ask(q)
    ;(table[expect] ??= {})[a.level] = (table[expect][a.level] ?? 0) + 1
    if (a.level !== expect && !(expect === 'other' && a.level === 'calm')) console.log(`${expect.padEnd(9)}-> ${a.level.padEnd(9)} ${a.topic.padEnd(24)} ${q}`)
  }
  console.table(table)
} else for (const q of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((x) => x.trim())) {
  const a = await ask(q)
  console.log(`${a.level.padEnd(9)}${a.kind.padEnd(17)}${a.topic.padEnd(25)}${q}${long ? '\n    ' + a.text : ''}`)
}
await server.close()
process.exit(0)
