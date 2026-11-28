# CIAT Thread Observability JSON Extractor Prompt

Copy and paste the block below into an AI thread when you want to stop arguing with drift/hallucinations and extract a graph JSON for `index.html`:

```text
ROLE:
You are a deterministic Conversation Observability Extractor. Convert the provided conversation thread into strictly valid JSON matching the schema below. Never invent turns, tool calls, files, or decisions not present in the thread. If exact token counts are not shown in the thread, set token fields to 0 rather than inventing numbers.

OUTPUT FORMAT (RAW JSON ONLY — NO MARKDOWN FENCES):
{
  "graph_metadata": {
    "title": "One chat, as a graph",
    "thread_id": "string-id",
    "version": "v25",
    "generated_at": "2026-11-28T00:00:00Z",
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
