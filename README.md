# CIAT Thread Observability Graph

Observability Reinforce Certian Paths, Allowing Them To Persist

A static, client-side **Conversation Observability Graph** and thread drift log built to run on **GitHub Pages** (`index.html`) with no backend server or cold-start sleep.

When long LLM threads fill the context window, models can drift, drop earlier rules, or lose track of which topic belonged to which conversation. This tool turns a thread into a structured JSON log (`ConversationObservabilityGraph`) and renders an interactive radial view to monitor reasoning flow, drift spikes, tools, topics, and approximate word/token load.

## Key Features
* **Outward Drift Spikes:** Turns flagged with `drift_score >= 0.35`, `status: "failed"`, or `gate_verdict` in `HOLD` / `BLOCK` push outside the main ring in crimson red with a dashed deviation line.
* **Word & Approximate Token Estimates:** Tracks word counts and estimates token load using a `~1.33` tokens-per-word English prose baseline (`est_tokens = round(words * 1.33)`), paired with aligned/success, drift/fail, and in-process ratios.
* **Topics, Tools & Telemetry:** Displays extracted topics, invoked tools, outer layer filters (`Topics`, `Decisions`, `Gates`, `Questions`), a turn-by-turn sequence grid, and a node/turn inspector.
* **Zero-Server Static Hosting:** Runs purely in HTML/CSS/SVG/JS so it stays fast and awake on GitHub Pages.

## Repository Files
* `index.html` — Static single-file dashboard and radial SVG renderer.
* `intake-prompt.md` — Extractor prompt that converts a pasted `THREAD:` transcript (or the current chat above the prompt when `THREAD:` is blank) into raw JSON.
* `schema.json` — JSON Schema for `ConversationObservabilityGraph`.
* `sample-thread.json` — Sample thread payload for quick testing.

## How to Use
1. Paste the prompt from `intake-prompt.md` into an LLM thread (either with a transcript under `THREAD:` or at the end of a live chat with `THREAD:` left blank) to get raw JSON output.
2. Open `index.html` (via GitHub Pages or locally in a browser).
3. Paste the extracted JSON into **Thread JSON Input** and click **Render Graph**.
4. Tap any turn node, red drift spike, inner node, outer label, or turn number button to inspect its details.

## Roadmap Note
This logger is an early thread-observability utility—future iterations may build on it further within **CIAT** (Context Integrity & Anchoring Technology). Stay tuned.
