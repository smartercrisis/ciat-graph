(function () {
  const CIAT = window.CIAT || (window.CIAT = {});

  const DEFAULT_DATA = {
    graph_metadata: {
      title: "Observability Reinforce Certain Paths, Allowing Them To Exist",
      thread_id: "ciat-drift-sample-01",
      version: "v28",
      generated_at: "2025-01-01T00:00:00.000Z",
      use_case: "support_qa",
      layout: { start_angle_deg: 215, end_angle_deg: 145, theme: "ciat_ferrari" }
    },
    summary_metrics: {
      tool_names: ["google_search", "web_code_canvas"],
      topic_names: ["Thread Drift Log", "~1.33x Token Estimate", "Outward Drift Spikes"]
    },
    turns: [
      {
        turn_index: 1, actor: "human",
        summary: "Log thread topics, tools, word/token load, and drift.",
        excerpt: "Please log the thread topics, tools, word and token load, and drift in one graph.",
        angle_deg: 215, words: 24, est_tokens: 32, drift_score: 0.0,
        drift_type: "", severity: "", drift_reason: "", expected_context: "", actual_context: "", recovery_action: "",
        resolved_at_turn: null, attachments: [], status: "success", gate_verdict: "PASS",
        review: { reviewer: "", disposition: "pending", owner: "", severity: "", follow_up_action: "", reviewed_at: "", notes: "" }
      },
      {
        turn_index: 2, actor: "agent",
        summary: "Maps schema, ~1.33x token estimate, and radial layout.",
        excerpt: "Here is the schema, the ~1.33x token estimate, and the radial layout.",
        angle_deg: 273, words: 46, est_tokens: 61, drift_score: 0.05,
        drift_type: "", severity: "", drift_reason: "", expected_context: "", actual_context: "", recovery_action: "",
        resolved_at_turn: null, attachments: [], status: "success", gate_verdict: "PASS",
        review: { reviewer: "", disposition: "pending", owner: "", severity: "", follow_up_action: "", reviewed_at: "", notes: "" }
      },
      {
        turn_index: 3, actor: "human",
        summary: "Wants drifted turns pushed outside the main circle.",
        excerpt: "Push drifted turns outside the main circle so drift is visually obvious.",
        angle_deg: 331, words: 30, est_tokens: 40, drift_score: 0.0,
        drift_type: "", severity: "", drift_reason: "", expected_context: "", actual_context: "", recovery_action: "",
        resolved_at_turn: null, attachments: [], status: "success", gate_verdict: "PASS",
        review: { reviewer: "", disposition: "pending", owner: "", severity: "", follow_up_action: "", reviewed_at: "", notes: "" }
      },
      {
        turn_index: 4, actor: "agent",
        summary: "Suggested server runtime over static HTML.",
        excerpt: "We could add a Node.js Express server to handle state and serve the dashboard.",
        angle_deg: 29, words: 58, est_tokens: 77, drift_score: 0.85,
        drift_type: "constraint_forget", severity: "high",
        drift_reason: "Agent proposed a server-side architecture despite explicit static-HTML-only constraint.",
        expected_context: "Strict requirement for static HTML only, no server runtime.",
        actual_context: "Proposed setting up a Node.js Express server to handle state.",
        recovery_action: "Revert to client-side JS only. Provide a static export button instead of a server backend.",
        resolved_at_turn: 5, attachments: [], status: "failed", gate_verdict: "BLOCK",
        review: { reviewer: "", disposition: "pending", owner: "", severity: "high", follow_up_action: "Confirm static-only constraint in next response", reviewed_at: "", notes: "" }
      },
      {
        turn_index: 5, actor: "human",
        summary: "Catches drift and enforces static dashboard layout.",
        excerpt: "No server — keep it static HTML. The dashboard must work from a static file.",
        angle_deg: 87, words: 22, est_tokens: 29, drift_score: 0.0,
        drift_type: "", severity: "", drift_reason: "", expected_context: "", actual_context: "", recovery_action: "",
        resolved_at_turn: null, attachments: [], status: "success", gate_verdict: "PASS",
        review: { reviewer: "qa-sample", disposition: "resolved", owner: "assistant", severity: "high", follow_up_action: "Monitor future turns for server proposals", reviewed_at: "2025-01-01T00:05:00.000Z", notes: "Human corrected drift in this turn." }
      },
      {
        turn_index: 6, actor: "agent",
        summary: "Renders full 3070-style dashboard with drift spikes.",
        excerpt: "Rendering the full static dashboard with outward drift spikes and labels.",
        angle_deg: 145, words: 44, est_tokens: 59, drift_score: 0.05,
        drift_type: "", severity: "", drift_reason: "", expected_context: "", actual_context: "", recovery_action: "",
        resolved_at_turn: null, attachments: ["index.html"], status: "success", gate_verdict: "PASS",
        review: { reviewer: "", disposition: "pending", owner: "", severity: "", follow_up_action: "", reviewed_at: "", notes: "" }
      }
    ],
    inner_nodes: [
      { node_id: "n1", node_type: "system_anchor", label: "Static Anchor", radius_ratio: 0.38, angle_deg: 215 },
      { node_id: "n2", node_type: "gate_check", label: "Drift Gate", radius_ratio: 0.72, angle_deg: 29 },
      { node_id: "n3", node_type: "tool_call", label: "Graph Renderer", radius_ratio: 0.62, angle_deg: 145 }
    ],
    chords: [
      { source_id: "turn_1", target_id: "n1", relation: "referenced_context", status: "success" },
      { source_id: "turn_4", target_id: "n2", relation: "referenced_context", status: "failed" },
      { source_id: "turn_5", target_id: "n2", relation: "referenced_context", status: "success" },
      { source_id: "turn_6", target_id: "n3", relation: "invoked_tool", status: "success" }
    ],
    outer_annotations: [
      { annotation_id: "a1", category: "topic", status: "accepted", label: "Thread Drift Log", turn_index: 1 },
      { annotation_id: "a2", category: "decision", status: "accepted", label: "Push drift outside ring", turn_index: 3 },
      { annotation_id: "a3", category: "gate", status: "blocked", label: "Turn 4 server drift", turn_index: 4 },
      { annotation_id: "a4", category: "question", status: "open", label: "Tune drift threshold", turn_index: 6 },
      { annotation_id: "a5", category: "topic", status: "accepted", label: "~1.33x Token Estimate", turn_index: 2 },
      { annotation_id: "a6", category: "decision", status: "accepted_by_default", label: "Static HTML only", turn_index: 6 }
    ]
  };

  CIAT.sample = { DEFAULT_DATA, repoSample: null };
})();
