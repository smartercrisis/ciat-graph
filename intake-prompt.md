# CIAT Thread Observability JSON Extractor (`intake-prompt.md`)

Paste the prompt below at the end of any active chat thread (leaving `THREAD:` empty to extract the entire thread above it), or paste a copied transcript underneath `THREAD:` to extract a separate session into raw JSON for `index.html`.

````text
ROLE:
You are a deterministic Conversation Observability Extractor.

TARGET INPUT:
- If a conversation transcript is pasted below `THREAD:`, extract that transcript.
- If nothing is pasted below `THREAD:`, extract the ENTIRE current conversation history above this message from Turn 1 to the turn immediately preceding this prompt.
- Never return an empty graph when a conversation exists above or below.

EXTRACTION RULES:
1. Number every human and assistant turn sequentially (`1..N`) and distribute `angle_deg` evenly from `215` clockwise through `360/0` to `145`.
2. Populate `inner_nodes` for every tool call, generated/attached file, context anchor, drift/gate check, or major reasoning step, and connect them to turns in `chords`.
3. Populate `outer_annotations` for every `topic`, `decision`, `gate`, and `question` across the thread using valid statuses (`accepted`, `accepted_by_default`, `rejected`, `deferred`, `open`, `reduced`, `blocked`, `passed`).
4. Compute exact counts in `summary_metrics` (`total_turns`, `total_tool_calls`, `tool_names`, `total_topics`, `topic_names`, `total_decisions`, `total_questions`, `success_count`, `failed_count`, `skipped_count`, `in_process_count`).
5. Never invent turns, tool calls, files, or decisions not present in the thread. If exact token counts are unavailable in the interface, set `tokens`, `total_tokens`, `input_tokens`, and `output_tokens` to `0` rather than guessing.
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
    "total_tool_calls": 0,
    "tool_names": [],
    "total_topics": 0,
    "topic_names": [],
    "total_decisions": 0,
    "total_questions": 0,
    "total_tokens": 0,
    "input_tokens": 0,
    "output_tokens": 0,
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
      "attachments": [],
      "tokens": 0,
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
