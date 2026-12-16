# CIAT Conversational Observability Graph 

Ferrari-token static dashboard with an always-visible graph, tabs **Load / Review / Report**, v28 schema validation, persisted review decisions, needs-review queue, global filters, privacy-first defaults, and optional gated BYOK.

## Files

- `index.html` — markup only
- `styles.css` — Ferrari token shell
- `schema.json` — complete v28 schema
- `sample-thread.json` — sample v28 graph
- `intake-prompt.md` — canonical v28 prompt
- `scripts/sync-prompt.mjs` — syncs `intake-prompt.md` into `js/prompt.js`
- `js/utils.js` — DOM/SVG helpers, validation display, clipboard
- `js/schema.js` — embedded schema + structural/semantic validator
- `js/prompt.js` — prompt loading/copy/download
- `js/sample-data.js` — embedded fallback sample
- `js/state.js` — state, settings, reviews, saved threads
- `js/model.js` — drift/review helpers, metrics, normalization, parsing
- `js/graph.js` — SVG graph, pan/zoom, minimap, filter dimming
- `js/ui.js` — KPIs, chips, queue, timeline, telemetry log, table, saved list
- `js/inspector.js` — node/turn inspector + review form
- `js/export.js` — JSON/CSV/review pack/MD/SVG/PNG/issue template
- `js/compare.js` — saved-thread comparison
- `js/llm.js` — gated BYOK runner + offline heuristic parser
- `js/telemetry.js` — opt-in PostHog
- `js/app.js` — boot, tabs, filters, playback, file/drop, keyboard

## Run locally

```bash
python3 -m http.server 8080
# open http://localhost:8080/
