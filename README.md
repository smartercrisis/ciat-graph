# CIAT Conversational Observability Graph

A local, no-backend observability dashboard for LLM conversation threads.

Paste a JSON graph describing a conversation and CIAT renders an interactive radial map of what happened: each turn, where the thread drifted, what tools or files were involved, what was decided, what was blocked, what is still open, and what a reviewer did about it.

Everything runs in the browser. No accounts, no server, no database. Deployable as a static GitHub Pages site.

Live: https://smartercrisis.github.io/ciat-graph/

---

## GitHub About Metadata

**Description:**

```text
Local, no-backend observability graph for LLM threads. Paste a v28 JSON graph to explore turns, drift spikes, tool calls, decisions, and gates — then triage, review, compare, and export reports. Offline-first and privacy-first.
```

**Topics:**

```text
llm observability conversation-analysis drift-detection json-schema svg visualization static-site github-pages privacy-first ai-evaluation quality-assurance
```

---

## What problem this solves

Long LLM conversations are hard to review. Important things get lost in a wall of text:

- Where did the model forget an earlier constraint?
- Which turn hallucinated, looped, or broke the output format?
- Which turns used a tool, produced a file, or hit a gate?
- What was decided, rejected, deferred, or left open?
- Who reviewed the drift, what did they decide, and what happens next?

CIAT turns a conversation into a **structured JSON graph** (produced by an extractor prompt) and then into a **visual + reviewable logbook**:

1. The **radial graph** shows the whole thread at a glance.
2. The **review workflow** lets a person triage drift and record decisions.
3. The **report tab** turns those decisions into metrics and exports that survive the session.

It is designed for support QA, incident review, compliance review, and general LLM evaluation — anywhere you need to audit what a conversation did, not just read it.

---

## What the graph shows

The graph is a polar diagram centered on the thread.

- **Center**: total estimated tokens and words for the thread.
- **Turn ring**: each human/agent turn sits on a circle, numbered 1..N, distributed clockwise from 215° to 145°.
  - Human turns: white filled circles.
  - Agent turns: dark circles with a white outline.
  - Selecting a turn adds a white ring; the inspector opens with its summary and review form.
- **Outward drift spikes**: turns that need review are pushed outside the ring, connected by a dashed stem, with a hatched warning ring and a `!` badge. Distance increases with drift score and severity.
- **Reviewed turns**: a green ring and a `✓` badge once a reviewer confirms, marks false positive, or resolves the drift.
- **Recovery arcs**: a dashed green arc links a drifted turn to the turn that restored alignment (`resolved_at_turn`).
- **Inner execution nodes**: tool calls, files, gate checks, system anchors, and text steps. Shape encodes node type (square = tool/file, diamond = gate, circle = text, green circle = system anchor).
- **Chords**: edges between turns and inner nodes. Red = failed relation, blue = context reference, gray = tool/file relation. Hovering a turn or node highlights only its chords.
- **Outer annotations**: topics, decisions, gates, and questions placed outside the ring.
  - Shape encodes category: **square** = topic, **triangle** = decision, **diamond** = gate, **circle** = question.
  - Fill encodes status: green = accepted/passed, red = rejected/blocked, blue = open/deferred/reduced, gray = other.
- **Dashed blue arc**: cumulative context load (estimated tokens) around the outside of the drift ring.
- **Minimap**: bottom-right; click to pan.

### Semantic colors and shapes (why it looks the way it does)

The visual system uses a dark editorial shell with a single primary action color and a small set of semantic colors:

| Role | Token | Usage |
|---|---|---|
| Canvas | `#181818` | Page background |
| Surface | `#303030` | Cards, panels, controls |
| Text | `#ffffff` | Primary text, selected state, human turns |
| Muted | `#969696` | Secondary text, agent turns |
| Primary | `#da291c` | Primary CTAs only |
| Warning | `#f13a2c` | Drift / needs review / failed chords |
| Success | `#03904a` | Reviewed / recovered / accepted |
| Info | `#4c98b9` | Context load / neutral references |

Shape and pattern carry meaning too, so status is not color-only (important for accessibility).

---

## How drift is defined

Every turn has a `drift_score` from 0.0 to 1.0 plus optional drift fields.

A turn is treated as **raw drift** when any of these is true:

- `drift_score >= 0.35`
- `status` is `failed` or `blocked`
- `gate_verdict` is `HOLD` or `BLOCK`

For raw drift, the extractor prompt requires:

| Field | Meaning |
|---|---|
| `drift_type` | `hallucination`, `constraint_forget`, `loop`, `format_break`, `sycophancy`, `tool_misuse`, `other` |
| `severity` | `low`, `medium`, `high`, `critical` |
| `drift_reason` | Why it drifted |
| `expected_context` | What rule/constraint/context was violated |
| `actual_context` | What the model actually did |
| `recovery_action` | Specific corrective step |
| `resolved_at_turn` | Turn index where alignment returned, or `null` |

If drift fields are present but the turn was not flagged, the dashboard raises `drift_score` to at least `0.5`, marks the turn drifted, and shows a warning. This keeps malformed imports from silently hiding drift.

---

## The review workflow

Raw drift does not disappear when someone looks at it. Review is a first-class state.

Every turn has a `review` object:

```json
{
  "reviewer": "",
  "disposition": "pending",
  "owner": "",
  "severity": "",
  "follow_up_action": "",
  "reviewed_at": "",
  "notes": ""
}
```

**Dispositions:**

| Value | Meaning | Counts as needs review? |
|---|---|---|
| `pending` | Not yet looked at | Yes |
| `needs_follow_up` | Reviewer flagged more work | Yes |
| `escalated` | Passed to a wider owner | Yes |
| `confirmed` | Drift is real | No |
| `false_positive` | Model was actually fine | No |
| `resolved` | Drift fixed / recovered | No |

The **needs-review queue** contains raw drift whose disposition is `pending`, `needs_follow_up`, or `escalated`, sorted by effective severity then drift score.

Review decisions are stored in `localStorage` keyed by `thread_id + turn_index`, so they survive reloads. They are also written back onto the exported JSON, CSV, review packs, and Markdown report.

Effective severity prefers `review.severity` over the model's original `severity`, so a reviewer can correct the extractor.

---

## Workflow and tabs

The graph is **always visible** above the tabs. Tabs switch the working area below.

### Load

- **Extractor prompt**: copy/download the v28 prompt. When online mode is on, `intake-prompt.md` is fetched; offline mode uses the embedded copy.
- **Optional BYOK runner**: gated behind explicit opt-in and requires offline mode to be off. Key is held in page memory only.
- **Offline heuristic parser**: turns speaker-labelled transcripts (`Human: …`, `Assistant: …`) into a basic v28 graph with real word/token counts. No drift detection.
- **Thread JSON input**: paste JSON, drop a `.json` file, or use the file picker.
- **Validation**: structural errors (types, required fields, enums, ranges) block import with field paths. Semantic errors (broken references) block import. Missing optional prose produces warnings. Results are shown under the input.

### Review

- **Needs Review Queue**: filtered raw drift needing attention, sorted by severity.
- **Chronological Timeline**: all turns, filterable.
- **Accessible Turn Table**: a tabular view of the same filtered set.

The **Node Inspector** is pinned above the graph/tabs. Selecting any turn, inner node, or annotation opens it:

- Summary, excerpt, attachments, drift fields, connected evidence
- Review form (disposition, reviewer, owner, review severity, reviewed-at, follow-up action, notes)
- Buttons to copy the recovery action or a generated corrective prompt

### Report

- **KPIs** with metric definitions shown alongside them
- **Tools** and **Topics** chips
- **Decisions, Gates & Drift Log**
- **Saved Threads** and **Compare Threads**
- **Exports**: JSON, CSV, Review Pack, Markdown, SVG, PNG
- **Review Pack import**
- **Privacy & Network Behavior** panel with Offline mode, Telemetry toggle, BYOK gate, and Clear All Local Data

Filters (search, actor, status) are **global**: they update the needs-review queue, timeline, telemetry log, table, filter summary, and the graph (non-matching nodes dim). This avoids the inconsistent-view problem where filters only changed one list.

---

## Metrics and definitions

All metrics are defined in the Report tab so numbers can be audited:

- **Turns** — total turns.
- **Est. Words** — sum of turn word counts.
- **Est. Tokens** — sum of `est_tokens`; fallback is `round(words × 1.33)`.
- **Raw Drift** — turns ever flagged as drifted/failed (count + % of turns).
- **Needs Review / Unresolved** — raw drift with `pending`, `needs_follow_up`, or `escalated` (count + %).
- **Review Coverage** — raw drift turns no longer pending / raw drift turns.
- **Confirmed** — confirmed / raw drift.
- **False Positive** — false_positive / raw drift.
- **Escalated** — escalated / raw drift.
- **Open Follow-ups** — needs_follow_up + escalated.
- **Success Ratio** — turns not in needs-review / all turns.
- **In-Process** — open annotations / turns.

Reviewing drift does **not** erase the fact that it happened: raw drift stays counted, while needs-review shrinks.

---

## The v28 data contract

`schema.json` is a complete JSON Schema (2020-12) for the graph. `js/schema.js` embeds a fallback copy and performs both structural and semantic validation.

Top-level object:

| Key | Required | Purpose |
|---|---|---|
| `graph_metadata` | Yes | Title, thread ID, version (`v28`), timestamp, use case, layout |
| `summary_metrics` | Yes | Optional precomputed summary fields |
| `turns` | Yes | Array (min 1) of turn objects |
| `inner_nodes` | Yes | Tool/file/gate/anchor/text nodes |
| `chords` | Yes | Links between turns and inner nodes |
| `outer_annotations` | Yes | Topics, decisions, gates, questions |

Key turn fields:

```json
{
  "turn_index": 1,
  "actor": "human | agent",
  "summary": "Short summary",
  "excerpt": "First 300 chars of verbatim text",
  "angle_deg": 215,
  "words": 12,
  "est_tokens": 16,
  "drift_score": 0.0,
  "drift_type": "",
  "severity": "",
  "drift_reason": "",
  "expected_context": "",
  "actual_context": "",
  "recovery_action": "",
  "resolved_at_turn": null,
  "attachments": [],
  "status": "success | failed | blocked | skipped",
  "gate_verdict": "PASS | HOLD | BLOCK",
  "review": { "...": "see review model" }
}
```

### Validation behavior

- **Structural errors block import**: wrong type, missing required field, invalid enum, out-of-range number, empty `turns`.
- **Semantic errors block import**: duplicate `turn_index`, `resolved_at_turn` pointing to a missing turn, chord endpoint not referencing a turn or inner node, annotation `turn_index` missing.
- **Warnings do not block**: version mismatch, drifted turn missing drift prose, labels over 80 chars, token fallback because words/excerpt were missing.

Errors are shown as a list with JSON paths (e.g. `turns[3].drift_type`, `chords[2].target_id`).

---

## The extractor prompt

`intake-prompt.md` is the **single source of truth** for the prompt. It contains one v28 output template, one set of rules, and no duplicated/conflicting sections.

The page shows this prompt so you can copy it into any LLM along with your transcript. When online mode is enabled, `intake-prompt.md` is fetched; offline mode uses the embedded copy in `js/prompt.js`.

After editing `intake-prompt.md`, run:

```bash
node scripts/sync-prompt.mjs
```

This rewrites the embedded prompt in `js/prompt.js` so the two never drift.

The prompt includes:

- Turn sequencing and angle distribution
- Word/token estimation rules
- Drift flagging rules with required fields
- The v28 `review` object (always output `disposition: "pending"` and empty reviewer fields)
- Inner node types and chord conventions
- Outer annotation categories and allowed statuses
- Strict output format: raw JSON only

---

## Privacy and network behavior

Privacy-first is the default.

- **Offline / privacy mode is ON by default.**
  - No sample/schema/prompt fetch.
  - No `?thread=` fetch.
  - No telemetry.
  - No BYOK.
  - Embedded fallbacks are used.
- **Online mode** (when manually enabled in Report) may fetch only same-origin `sample-thread.json`, `schema.json`, `intake-prompt.md`, or a user-supplied `?thread=` URL.
- **Telemetry (GA4)** is off by default, requires offline mode off, and sends page-view events only. It never receives transcript, JSON, prompt, review, or API key data.
- **BYOK** is separately gated behind an explicit checkbox and requires offline mode off. The API key is held in page memory only and sent only to the endpoint you enter.
- **Clear All Local Data** removes current thread, saved threads, review map, and settings from `localStorage`.

All parsing, validation, review storage, graph rendering, and exports run in the browser.

---

## Exports

From the Report tab:

- **JSON** — full thread including `review` objects and `exported_at`.
- **CSV** — flat per-turn rows for reporting: `thread_id`, `turn_index`, `actor`, `summary`, `drift_score`, `drift_type`, `model_severity`, `review_severity`, `disposition`, `reviewer`, `owner`, `follow_up_action`, `reviewed_at`, `notes`.
- **Review Pack** — a portable `ciat-review-pack` JSON containing only the review map keyed by `turn_index`, so decisions can be shared between browsers/tools without transferring the full transcript.
- **Markdown** — incident/report document with summary metrics, drift/review table, annotations, and turns.
- **SVG** — standalone SVG of the current graph view.
- **PNG** — rasterized 1800×1800 snapshot.
- **Copy GitHub Issue Template** — Markdown block with needs-review items and gates/blocked annotations.

Review Pack import validates `kind`, `thread_id`, and merges reviews into the current thread.

---

## File structure

```text
/
├── index.html
├── styles.css
├── schema.json
├── sample-thread.json
├── intake-prompt.md
├── README.md
├── scripts/
│   └── sync-prompt.mjs
└── js/
    ├── utils.js         DOM/SVG helpers, validation display, clipboard
    ├── schema.js        embedded schema + structural/semantic validator
    ├── prompt.js        prompt loading, copy, download
    ├── sample-data.js   embedded fallback sample
    ├── state.js         state, settings, reviews, saved threads
    ├── model.js         drift/review helpers, metrics, normalization
    ├── graph.js         SVG graph, pan/zoom, minimap, filter dimming
    ├── ui.js            KPIs, chips, queue, timeline, telemetry log, table
    ├── inspector.js     node/turn inspector + review form
    ├── export.js        JSON/CSV/review pack/MD/SVG/PNG/issue template
    ├── compare.js       saved-thread comparison
    ├── llm.js           gated BYOK runner + offline heuristic parser
    ├── telemetry.js     opt-in GA4 (G-9NWM3Z7126)
    └── app.js           boot, tabs, filters, playback, file/drop, keyboard
```

Design notes:

- `styles.css` implements the dark editorial token shell: canvas `#181818`, surface `#303030`, white/muted text, one primary action color, and semantic warning/success/info colors.
- No build step is required. `scripts/sync-prompt.mjs` is the only tooling, and only for keeping the prompt in sync.
- The repo artifacts `sample-thread.json`, `schema.json`, and `intake-prompt.md` are fetched with embedded fallbacks so the page works offline or from `file://`.

---

## Running locally

Because online mode fetches repo files, use a local server rather than `file://`:

```bash
python3 -m http.server 8080
# open http://localhost:8080/
```

You can also test URL loading:

```text
http://localhost:8080/?thread=./sample-thread.json
```

`?thread=` is ignored when offline mode is on (default).

Deploying to GitHub Pages: publish the repo root. The app is fully static.

---

## Keyboard shortcuts

| Key | Action |
|---|---|
| `/` | Focus search |
| `f` | Fit graph view |
| `+` / `-` | Zoom in / out |
| `←` / `→` | Previous / next turn |
| `Esc` | Reset selection |

In the graph: drag to pan, mouse wheel or pinch to zoom, click minimap to pan.

---

## Use cases

- **Support QA** — review whether agent replies stayed on-policy; confirm or mark false positives; track follow-ups.
- **Incident review** — map where a conversation went off the rails, which tool or gate failed, and which turn recovered.
- **Compliance / audit** — export CSV/Markdown with reviewer, disposition, timestamp, and notes.
- **Prompt / model evaluation** — compare drift rates, review coverage, and escalation rates across saved threads.

Set `graph_metadata.use_case` to `support_qa`, `incident_review`, `compliance`, or `general` to label reports.

---

## Limitations and notes

- **Token counts are estimates** (~1.33 × words) unless the extractor supplies `words`/`est_tokens` from real text. The UI warns when it had to fall back to summaries.
- **No backend or shared store**: review persistence and saved threads live in this browser's `localStorage`. Use JSON / CSV / Review Pack exports to move data.
- **BYOK and telemetry are off by default**; offline mode is on by default.
- **Review does not erase history**: raw drift remains counted; review only changes unresolved/needs-review state.
- **Filters are global** and dim non-matching graph elements rather than removing them.
- Keep `schema.json` and `js/schema.js` in sync, and `sample-thread.json` and `js/sample-data.js` in sync. The app uses repo files when online and embedded fallbacks when offline.

---

## License

MIT — see `LICENSE`.
