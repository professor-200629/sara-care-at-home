// Recorded audio through Sara's local proxy; captions and domain persistence.
// This deliberately does not simulate permission, a browser mic or a speaker.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { activePrescriptionFor, initial, migrate, respond } from '../care.mjs';

const base = process.env.SARA_APP_URL || 'http://localhost:3000';
for (const lang of ['en', 'te']) {
  let state = initial();
  for (const turn of ['plan', 'report', 'history']) {
    if (turn === 'history') state = migrate(JSON.parse(JSON.stringify(state)));
    const clip = await readFile(new URL(`../test/medicine/${lang}-${turn}.flac`, import.meta.url));
    const res = await fetch(`${base}/api/transcribe?lang=${lang}`, {
      method: 'POST', headers: { 'Content-Type': 'audio/flac' }, body: clip
    });
    assert.equal(res.status, 200, 'Start Sara and wait for the local speech models.');
    const { text } = await res.json();
    const reply = respond(state, text, lang + '-IN');
    console.log(`[${lang}] ${text} → ${reply}`);
    if (turn === 'plan') assert.ok(reply.includes(activePrescriptionFor(state).items[0][lang]));
    if (turn === 'report') {
      assert.equal(state.lastIntent, 'dose-log');
      respond(state, text, lang + '-IN');
      assert.equal(state.lastIntent, 'dose-duplicate');
    }
    if (turn === 'history') assert.equal(state.lastIntent, 'dose-query');
    assert.equal(state.doses.length, turn === 'plan' ? 0 : 1);
  }
}
