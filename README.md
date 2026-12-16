# CIAT Conversational Observability Graph

A local, no-backend observability dashboard for LLM conversation threads.

Paste a JSON graph describing a conversation and CIAT renders an interactive radial map of what happened: each turn, where the thread drifted, what tools or files were involved, what was decided, what was blocked, what is still open, and what a reviewer did about it.

Everything runs in the browser. No accounts, no server, no database. Deployable as a static GitHub Pages site.

Live: https://smartercrisis.github.io/ciat-graph/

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
