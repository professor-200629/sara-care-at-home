# Test tools (used by Claude; bash)

Rules first: project `CLAUDE.md` and `handoff-sara.md` section 4. Saved states and films go to `%TEMP%\sara-phone`, never into this project: they hold health data.

**phone/** (A36 on the cable)
- `save.sh <name>` before a test, `same.sh <name>` after it, `restore.sh <name>` if it changed.
- `open.sh` opens Sara and hooks the page; `cdp.mjs <file.js>` runs code in her page (`lib.js` and `ask.js` first: then `return await ask("…")`).
- `list.sh` her reminders (times only), `inject.sh <seconds> "<title>" [te]` a test alarm beside his own ones (`inject.sh 0 x` takes it out), `shadetap.sh "<title>" "<button>"` taps her notification.
- `restart.sh` fresh start, `start.sh <name>` films one, `gaps.mjs <film>` standstills, `sheet.sh <film> <start> <step> <count> <out.jpg>` picture strip.
- A page point becomes a screen point: x×2.8125, y×2.8125+100.

**brain/**
- `ask.mjs <file.txt> [long]` asks her every line of a file without internet; `ask.mjs <people.json>` gives the honest score of newly written people. Write them with someone who has not seen the rules, and score before anything is taught.

**browser/** (start the dev server `sara-web` again after every edit; the microphone is switched off inside)
- `shots.mjs <folder> <en|te> <1|1.3> [pages|all] [360x600]` pictures of all pages, `contrast.mjs <en|te> <scale> [360x600]` (also lists letters under 18 px and taps under 56 px), `demo.mjs` the finale demo with a pretend microphone, `film2.mjs` the movements. `taps.mjs <folder>` taps through the safety and ease rules on the finished build (`npm run build` first, no server); every line must say ok.
- `say-lines.mjs '["line 1","line 2"]'` says each line to Sara's brain as if spoken (example person, offline brain, Simulation, Hands-free off) and prints what she said with language and speed, her reminders and the emergency phase. Dev server `sara-web` on 5174. Never ask danger sentences on his phone: ask them here.
- `responder-replay.mjs` both sides of Sara Responder through the real relay ntfy.sh: the app on 5174 (speech takes real time, "Sara, help me" by voice, example person) and the team's page (`PAGE=` another address; default the live page). `EARLY=1` presses Accept while the steps still run. Prints every line Sara starts, finishes or has cut.
  Both: `HOUR=7.5` shows the app at half past seven (the light follows the hour), `WHO=student` a 19-year-old without medicines. An edited file gets a second copy in the running server: the script then sees an empty app. Restart the server.
