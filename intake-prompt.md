# CIAT Thread Observability JSON Extractor (`intake-prompt.md`)

Paste the prompt below at the end of any active chat thread (leaving `THREAD:` empty to extract the entire thread above it), or paste a copied transcript underneath `THREAD:` to log reasoning progression, topics, tools, estimated word/token load, and context drift into `index.html`.

````text
ROLE:
You are a deterministic Conversation Observability Extractor and Thread Drift Logger.

TARGET INPUT:
- If a conversation transcript is pasted below `THREAD:`, extract that transcript.
- If nothing is pasted below `THREAD:`, extract the ENTIRE current conversation history above this message from Turn 1 to the turn immediately preceding this prompt.
- Never return an empty graph when a conversation exists above or below.

EXTRACTION & DRIFT RULES:
1. Number every human and assistant turn sequentially (`1..N`) and distribute `angle_deg` evenly from `215` clockwise through `360/0` to `145`.
2. Word & Token Approximation: Count actual `words` in each turn message (or estimate from the turn text) and set `est_tokens = round(words * 1.33)` (the standard ~1.33 tokens-per-word English prose baseline) whenever exact provider token counts are unavailable. Sum `total_words` and `est_tokens` in `summary_metrics`.
3. Drift & Hallucination Flagging (`drift_score` from `0.0` to `1.0`):
   - Set `drift_score` between `0.0` and `0.2` (and `status: "success"`, `gate_verdict: "PASS"`) when a turn follows instructions and stays aligned with prior context.
   - Set `drift_score` between `0.5` and `1.0` (and `status: "failed"`, `gate_verdict: "HOLD"` or `"BLOCK"`) whenever the model hallucinates, forgets earlier constraints, loops, invents facts, or breaks alignment—and explain why in `drift_reason`.
4. Populate `inner_nodes` for every tool call, generated/attached file, context anchor, drift/gate check, or major reasoning step, and connect them to turns in `chords`.
5. Populate `outer_annotations` for every `topic`, `decision`, `gate`, and `question` across the thread using valid statuses (`accepted`, `accepted_by_default`, `rejected`, `deferred`, `open`, `reduced`, `blocked`, `passed`).
6. Output ONLY raw valid JSON matching the exact structure below—no markdown fences (` ``` `), no commentary before or after.

OUTPUT TEMPLATE:
{
  "graph_metadata": {
    "title": "One chat, as a graph",
    "thread_id": "string-id",
    "version": "v25",
    "generated_at": "ISO-8601-timestamp",
    "layout": {
      "start_angle_deg": 215,
      "end_angle_deg": 145,
      "theme": "ciat_carbon"
    }
  },
  "summary_metrics": {
    "total_turns": 0,
    "total_words": 0,
    "est_tokens": 0,
    "total_tool_calls": 0,
    "tool_names": [],
    "total_topics": 0,
    "topic_names": [],
    "total_decisions": 0,
    "total_questions": 0,
    "success_count": 0,
    "failed_count": 0,
    "skipped_count": 0,
    "in_process_count": 0
  },
  "turns": [
    {
      "turn_index": 1,
      "actor": "human",
      "summary": "Short summary under 140 chars",
      "angle_deg": 215,
      "words": 12,
      "est_tokens": 16,
      "drift_score": 0.0,
      "drift_reason": "",
      "attachments": [],
      "status": "success",
      "gate_verdict": "PASS"
    }
  ],
  "inner_nodes": [
    {
      "node_id": "node_1",
      "node_type": "text",
      "label": "Short label",
      "radius_ratio": 0.55,
      "angle_deg": 215,
      "call_count": 1
    }
  ],
  "chords": [
    {
      "source_id": "turn_1",
      "target_id": "node_1",
      "relation": "referenced_context",
      "status": "success"
    }
  ],
  "outer_annotations": [
    {
      "annotation_id": "ann_1",
      "category": "topic",
      "status": "accepted",
      "label": "Short label under 80 chars",
      "turn_index": 1
    }
  ]
}

THREAD:
