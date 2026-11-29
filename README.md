# CIAT Thread Observability Graph

**Observability reinforces certain paths, allowing them to exist.**

A static, client-side **Conversation Observability Graph** and thread drift log built to run natively on **GitHub Pages** (`index.html`)—no backend server, no cold starts.

When long LLM threads fill the context window, models can drift, forget earlier constraints, or lose track of which topic belonged to which conversation. This tool turns a messy transcript into a structured JSON log (`ConversationObservabilityGraph`) and renders it as an interactive radial view. It helps you answer the most important question: **"What changed, why does it matter, and what should I do about it?"**

## ✨ Key Features

* **Actionable Drift Explanations:** When a turn is flagged for drifting, the inspector doesn't just say it failed—it shows the *Expected Context*, the *Actual Context* (what the model did instead), and a suggested *Recovery Action* to get back on track.
* **Chronological Timeline View:** While the radial layout is memorable for seeing the "shape" of a conversation, the new Timeline view provides a compact, chronological turn-by-turn list. This makes cause-and-effect easy to trace.
* **Outward Radial Drift Spikes:** Turns flagged with `drift_score >= 0.35`, `status: "failed"`, or a `BLOCK` gate verdict visually push outside the main ring in crimson red, connected by a dashed deviation line.
* **Safe & Robust Rendering:** Pasted JSON is treated as strictly untrusted input. All dynamic data (summaries, labels, tool names) is rendered using safe DOM APIs (`textContent`) to prevent XSS. 
* **Interactive Controls:** Search through turns, filter by actor or drift status, zoom/pan the graph, and export your reviewed JSON with a single click.
* **Word & Approximate Token Estimates:** Tracks word counts and estimates token load using a `~1.33` tokens-per-word English prose baseline, clearly labeled as an estimate. 
* **Zero-Server Static Hosting:** Runs purely in HTML, CSS, SVG, and vanilla JavaScript, ensuring it stays fast, secure, and free to host on GitHub Pages.

## 📂 Repository Files

* `index.html` — The single-file static dashboard containing the UI, safe DOM rendering logic, and radial SVG renderer.
* `intake-prompt.md` — The deterministic v26 extractor prompt. Converts a pasted `THREAD:` transcript (or the active chat) into strict JSON, including the new actionable drift fields.
* `schema.json` — The updated JSON Schema for `ConversationObservabilityGraph`, validating the new actionable fields and review states.
* `sample-thread.json` — A v26 sample payload to quickly test the new UI features.

## 🚀 How to Use

1. Copy the prompt from `intake-prompt.md` into your LLM thread. 
   * *Note: Paste a transcript under `THREAD:`, or leave it blank to analyze the live chat up to that point.*
2. Open `index.html` (via GitHub Pages or locally).
3. Paste the raw JSON output into the **Thread JSON Input** and click **Render Graph**.
4. Interact with the dashboard:
   * Click any **turn node**, **red drift spike**, or **outer label** to open the inspector.
   * Review the *Actionable Drift* box and click **✓ Mark as Reviewed** to visually clear the drift spike.
   * Use the **Timeline** view at the bottom to read the conversation chronologically.
   * Use the **Export JSON** button to save the graph state (including your reviewed flags).

## 🗺️ Roadmap

This logger is an early thread-observability utility. Future iterations will continue to build out the **CIAT** (Context Integrity & Anchoring Technology) ecosystem—focusing on automated threshold calibration, model-specific token estimation, and live-streaming graph updates. Stay tuned.
