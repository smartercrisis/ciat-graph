# CIAT Graph

Offline, browser-based LLM observability graph for drift audits, portable memory blocks, and cross-LLM context migration.

Paste a v28 JSON graph (or run the included extractor prompt on any chat transcript) to inspect turns, drift spikes, tool calls, decisions, and gates on a single radial map—no backend, no accounts, no build step.

**Live:** [https://smartercrisis.github.io/ciat-graph/](https://smartercrisis.github.io/ciat-graph/)

---

## Why Use It

Long LLM threads bury failures inside walls of text. CIAT turns a conversation into:
1. **A radial graph** showing turns, outward drift spikes, recovery arcs, tool/file nodes, and outer annotations.
2. **A review queue** to triage flagged drift (`pending`, `confirmed`, `false_positive`, `resolved`, `needs_follow_up`, `escalated`) and save decisions locally.
3. **Portable exports**—reuse JSON or Markdown packs as memory/context blocks when migrating conversations between models, or export CSV/SVG/PNG for QA and audit logs.

---

## Quick Start

1. Open [the live app](https://smartercrisis.github.io/ciat-graph/) (or serve the repo locally with `python3 -m http.server 8080`).
2. In the **Load** tab, copy the **v28 extractor prompt** (`intake-prompt.md`) and run it on your transcript in any LLM to get raw JSON.
3. Paste or drop the `.json` file into the input box. Structural and semantic errors are blocked with exact field paths.
4. Click any turn or node to inspect it and record review notes in the pinned **Node Inspector**.
5. Switch to **Report** to filter, compare saved threads, or export.

---

## Reading the Graph

* **Center:** Estimated tokens and word count for the thread.
* **Turn ring:** Human turns (white circles) and agent turns (dark circles with white outline), ordered clockwise from `215°` to `145°`.
* **Drift spikes:** Turns flagged with `drift_score >= 0.35`, `status: failed | blocked`, or `gate_verdict: HOLD | BLOCK` push outward with a warning ring and `!` badge.
* **Recovery & review:** Reviewed turns show a green ring with a `✓` badge; dashed green arcs link drifted turns to `resolved_at_turn`.
* **Inner nodes & chords:** Tool/file nodes (square), gates (diamond), text steps (circle), system anchors (green circle). Chords are red (failed), blue (context), or gray (tool/file).
* **Outer annotations:** Topics (square), decisions (triangle), gates (diamond), and questions (circle), colored green (accepted/passed), red (rejected/blocked), blue (open/deferred), or gray (other).

---

## Exports & Cross-LLM Memory

From the **Report** tab:
* **JSON** — Full thread with review states (reusable as a portable memory/context block for another LLM).
* **Markdown** — Clean incident/QA report with metrics, drift table, annotations, and turn summary.
* **Review Pack** — Lightweight `ciat-review-pack` JSON containing only review decisions keyed by `turn_index`.
* **CSV** — Flat per-turn rows for spreadsheets and reporting.
* **SVG / PNG** — Vector snapshot or `1800×1800` raster image of the graph.
* **GitHub Issue Template** — Copyable Markdown block of unresolved drift and blocked gates.

---

## Privacy & Local Storage

* **Offline mode is ON by default:** no fetches, no telemetry, no BYOK requests.
* **Browser-only state:** Saved threads and reviews live in `localStorage`. Export JSON/CSV/Review Packs to move data across browsers or models.
* **Opt-in only:** Online mode (for same-origin `sample-thread.json`, `schema.json`, `intake-prompt.md`, or `?thread=`), GA4 telemetry (page views only), and BYOK runner are all off by default. Use **Clear All Local Data** in **Report** to wipe storage.

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `/` | Focus search |
| `f` | Fit graph view |
| `+` / `-` | Zoom in / out |
| `←` / `→` | Previous / next turn |
| `Esc` | Reset selection |

---

## Maintenance

* **Keep prompt synced:** After editing `intake-prompt.md`, run `node scripts/sync-prompt.mjs` to update the embedded fallback in `js/prompt.js`.
* **Keep schemas synced:** Mirror edits between `schema.json` / `js/schema.js` and `sample-thread.json` / `js/sample-data.js`.
* **Deploy:** Publish the repository root to GitHub Pages. No build step required.

## License

MIT — see `LICENSE`.
