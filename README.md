# CIAT Graph

A local, no-backend logbook for LLM conversations. Paste the structured JSON your model produces at the end of a thread; get a geometric map of what was decided, what stalled, what was dropped, and how far the conversation drifted from its starting point.

**No backend. No analytics. No network requests. Your threads stay in your browser.**

## Why

Context windows grow, but after enough turns models start confabulating earlier decisions. The graph is a not-so-formal log: a referenceable record of what was actually discussed, approved, blocked, or skipped, that survives long after the transcript has scrolled away. It is not a summary. It is a receipt.

## Quickstart

1. Open `index.html` in any modern browser, or host it on GitHub Pages / Netlify Drop.
2. Click **Intake prompt** and copy it.
3. Paste the prompt at the end of an LLM thread. The model replies with JSON.
4. Paste that JSON into the app (**Paste JSON**). The graph renders.
5. Press **Save** to keep it in your local library. **Export** to get a `.json` file.

No account. No signup. No API key.

## What the graph means

- **Outer ring** — one node per turn, counter-clockwise from turn 1.
- **Colour** — warm orange for human turns, blue for agent turns.
- **Ring tick** — turn-level status (approved / in progress / skipped / blocked).
- **Inner ring** — topics, tools, artifacts, gates, decisions. Shape encodes type, colour encodes status.
- **Arcs** — topic spans. A returning topic gets a second arc.
- **Chords** — relations between turns and inner nodes. Dashed = reference, solid = reply, thick = tool call.
- **Yellow spiral** — cumulative lexical divergence between consecutive turn summaries. The further the spiral pushes outward, the more the thread is wandering.

## Status meanings

Applied strictly, in the intake prompt and in the app:

| status | meaning |
|---|---|
| `approved` | a decision was made and stands |
| `in_progress` | open question, active work, unresolved |
| `skipped` | deliberately dropped, rejected, deferred |
| `blocked` | attempted but could not proceed |

**Blocked is not a synonym for rejected.** A blocked item is where a thread rots. The app gives blocked items their own panel section for that reason.

## Analytics

- Turn count, word count over turn summaries.
- Token estimate: `chars / 4`, labelled as heuristic. No tokenizer, no API.
- Context-window pressure against a 20k reference window.
- Status counts and a blocked list.
- Drift percentage (cumulative Jaccard divergence between consecutive turn summaries).
- Topic tags.

## Schema

See [`schema.json`](./schema.json) for the canonical shape. The app also accepts the older `graph_metadata / inner_nodes / outer_annotations` format — both are normalised on load.

The intake prompt lives in [`intake-prompt.md`](./intake-prompt.md) and is also copyable from the app's **Intake prompt** button.

## Raw-chat fallback

If you don't have the JSON, **Paste raw chat** does a local best-effort parse: it detects `User:` / `Assistant:` prefixes or blank-line blocks, and uses the first ~18 words of each turn as a summary. It does **not** infer decisions or topics. The limitation is stated in the modal.

## Privacy

- The app makes **zero** outbound network requests. No fonts, no analytics, no CDN, no telemetry.
- Threads are stored in `localStorage` under the page's origin. They never leave your machine.
- Export/import via JSON covers the case where you move domains and localStorage doesn't follow.
- If you fork this and add a Google Fonts link, an analytics snippet, or a CDN script, you break the tool's core promise. Don't.

## Deploy

### GitHub Pages
1. Push to a public repo.
2. Settings → Pages → deploy from `main`, root folder.
3. Your URL will be `https://<user>.github.io/ciat-graph/`.

### Netlify Drop
1. Drag the repo folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
2. Done.

## Contributing

Issues and PRs welcome. Keep the single-file, no-dependency, no-network promise intact. If a change requires a build step or a server, it belongs in a fork, not here.

## License

MIT. See [`LICENSE`](./LICENSE).
