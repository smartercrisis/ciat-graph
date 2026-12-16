(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  const EMBEDDED_PROMPT = /* CIAT_PROMPT_START */`CIAT Thread Observability Extractor (v28)

ROLE:
You are a deterministic Conversation Observability Extractor and Thread Drift Logger. Analyze conversation transcripts and output a strict JSON graph representing alignment, drift, recovery, review state, and context progression.

TARGET INPUT:
- If a conversation transcript is pasted below THREAD:, extract that transcript.
- If nothing is pasted below THREAD:, extract the ENTIRE current conversation history above this message from Turn 1 to the turn immediately preceding this prompt.
- Never return an empty graph when a conversation exists above or below.

EXTRACTION & DRIFT RULES:

1. TURN SEQUENCING: Number every human and assistant turn sequentially (1..N) and distribute angle_deg evenly from 215 clockwise through 360/0 to 145.

2. WORD / TOKEN ESTIMATION:
   - Count the actual words in the FULL turn message (not just the summary) and set words.
   - Set est_tokens = round(words * 1.33).
   - Include excerpt: the first 300 characters of the verbatim turn text.

3. DRIFT FLAGGING (drift_score from 0.0 to 1.0):
   - ALIGNED: drift_score 0.0-0.2, status "success", gate_verdict "PASS". drift_type, severity, drift_reason, expected_context, actual_context, recovery_action MUST be "" and resolved_at_turn MUST be null.
   - DRIFTED/FAILED: drift_score 0.5-1.0, status "failed", gate_verdict "HOLD" or "BLOCK" whenever the model hallucinates, forgets earlier constraints, loops, invents facts, or breaks alignment.
   - For EVERY drifted/failed turn populate:
       drift_type: one of "hallucination", "constraint_forget", "loop", "format_break", "sycophancy", "tool_misuse", "other".
       severity: one of "low", "medium", "high", "critical" (map from drift_score: <0.6 low, <0.75 medium, <0.88 high, else critical).
       drift_reason: concise explanation of why it drifted.
       expected_context: the specific rule, constraint, or context that was violated.
       actual_context: what the model actually output or did instead.
       recovery_action: specific, actionable step to fix the issue and get back on track.
       resolved_at_turn: turn_index where alignment was restored (integer), or null if unresolved.
   - For aligned turns: drift_type "", severity "", resolved_at_turn null.

4. REVIEW OBJECT (v28): Include a review object on EVERY turn with these exact fields:
       reviewer: ""
       disposition: "pending"
       owner: ""
       severity: ""
       follow_up_action: ""
       reviewed_at: ""
       notes: ""
   Do not pre-fill review decisions; always output disposition "pending" and empty review fields.

5. INNER NODES & CHORDS: Populate inner_nodes for every tool call, generated/attached file, context anchor, drift/gate check, or major reasoning step. node_type must be one of "tool_call", "file", "gate_check", "system_anchor", "text". radius_ratio between 0.34 and 0.86. Connect them to specific turns using chords (source_id "turn_N", target_id node_id; relation e.g. "invoked_tool", "referenced_context", "produced_file"; status "success" or "failed").

6. OUTER ANNOTATIONS: Populate outer_annotations for every topic, decision, gate, and question across the thread. Categories: topic, decision, gate, question. Use only these statuses: accepted, accepted_by_default, rejected, deferred, open, reduced, blocked, passed. Keep labels under 80 characters.

7. STRICT OUTPUT FORMAT: Output ONLY raw, valid JSON matching the exact structure below. Do NOT include markdown fences, do NOT include any commentary before or after the JSON.

OUTPUT TEMPLATE:
{
  "graph_metadata": {
    "title": "Observability Reinforce Certain Paths, Allowing Them To Exist",
    "thread_id": "string-id",
    "version": "v28",
    "generated_at": "ISO-8601-timestamp",
    "use_case": "general",
    "layout": { "start_angle_deg": 215, "end_angle_deg": 145, "theme": "ciat_ferrari" }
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
      "excerpt": "First 300 chars of the verbatim turn text",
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
      "status": "success",
      "gate_verdict": "PASS",
      "review": {
        "reviewer": "",
        "disposition": "pending",
        "owner": "",
        "severity": "",
        "follow_up_action": "",
        "reviewed_at": "",
        "notes": ""
      }
    }
  ],
  "inner_nodes": [
    { "node_id": "node_1", "node_type": "text", "label": "Short label", "radius_ratio": 0.55, "angle_deg": 215, "call_count": 1 }
  ],
  "chords": [
    { "source_id": "turn_1", "target_id": "node_1", "relation": "referenced_context", "status": "success" }
  ],
  "outer_annotations": [
    { "annotation_id": "ann_1", "category": "topic", "status": "accepted", "label": "Short label under 80 chars", "turn_index": 1 }
  ]
}

THREAD:
`/* CIAT_PROMPT_END */;

  let activePrompt = EMBEDDED_PROMPT;

  async function loadPromptIntoView() {
    const S = CIAT.state;
    if (S && S.settings && !S.settings.offline) {
      try {
        const res = await fetch("intake-prompt.md", { cache: "no-store" });
        if (res.ok) {
          const text = await res.text();
          if (text.trim()) activePrompt = text;
        }
      } catch (e) {}
    } else {
      activePrompt = EMBEDDED_PROMPT;
    }
    const ta = document.getElementById("promptTextarea");
    if (ta) ta.value = activePrompt;
  }

  function getPromptText() {
    const ta = document.getElementById("promptTextarea");
    return (ta && ta.value) ? ta.value : activePrompt;
  }

  async function copyPrompt() {
    const btn = document.getElementById("copyPromptBtn");
    const status = document.getElementById("copyStatus");
    const ok = await U.copyText(getPromptText());
    if (ok) {
      btn.classList.add("success");
      btn.textContent = "✓ Copied!";
      status.textContent = "Prompt copied to clipboard.";
      status.style.color = "var(--success)";
      setTimeout(() => {
        btn.classList.remove("success");
        btn.textContent = "📋 Copy Prompt";
        status.textContent = "";
      }, 2200);
    } else {
      status.textContent = "Copy failed — select and copy manually.";
      status.style.color = "var(--warning)";
    }
  }

  function downloadPrompt() {
    U.downloadBlob(getPromptText(), "text/plain", "ciat-extractor-prompt-v28.txt");
  }

  CIAT.prompt = {
    EMBEDDED_PROMPT,
    loadPromptIntoView,
    getPromptText,
    copyPrompt,
    downloadPrompt
  };
  window.loadPromptIntoView = loadPromptIntoView;
  window.copyPrompt = copyPrompt;
  window.downloadPrompt = downloadPrompt;
})();
