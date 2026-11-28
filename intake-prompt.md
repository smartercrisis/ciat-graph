# Intake prompt

Paste this at the **end** of any LLM thread. The model replies with the JSON this app renders. No API, no server — you copy, it generates.

---

You are producing a machine-readable log of THIS conversation, for later human reference. It is not a summary of praise or intent — it is a factual record of what was discussed, decided, dropped, and blocked.

Output ONLY valid JSON. No prose, no markdown fences, no explanation.

Schema:

```json
{
  "meta": {
    "title": "<short title of this thread, max 8 words>",
    "goal": "<the user's original objective in one sentence>",
    "generated_at": "<ISO 8601 timestamp>"
  },
  "turns": [
    {
      "i": 1,
      "actor": "human | agent",
      "summary": "<what this turn actually did, max 20 words, factual>",
      "status": "approved | in_progress | skipped | blocked"
    }
  ],
  "nodes": [
    {
      "id": "n1",
      "type": "topic | decision | question | artifact | tool | gate",
      "label": "<2-6 word label>",
      "turn": 1,
      "status": "approved | in_progress | skipped | blocked"
    }
  ],
  "chords": [
    { "from": "turn_1", "to": "n1", "relation": "replied_to | invoked_tool | generated_asset | referenced_context" }
  ],
  "annotations": [
    {
      "id": "a1",
      "kind": "topic | decision | question | gate",
      "label": "<2-8 word label>",
      "turn": 1,
      "end_turn": 2,
      "status": "approved | in_progress | skipped | blocked"
    }
  ]
}
```

RULES

1. One `turns[]` entry per real turn. Do not invent, merge, or skip turns.
2. `status` meanings, applied strictly:
   - `approved`    = a decision was made and stands
   - `in_progress` = open question, active work, or unresolved item
   - `skipped`     = deliberately dropped, rejected, or deferred
   - `blocked`     = attempted but could not proceed (do not use as a synonym for rejected)
3. Topics are 2-6 word noun phrases. If a topic returns later, reuse the exact same label.
4. `annotations[]` is where the interesting record lives: every decision, every open question, every scope reduction. Include them all, with the turn they occurred on and `end_turn` if they span turns.
5. Summaries are factual. No praise, no hedging, no "the user asked about" filler.
6. If a field is genuinely unknown, use `null`. Never fabricate.

Now produce the JSON for this conversation.
