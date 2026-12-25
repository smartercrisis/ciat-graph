(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils || {
    countWords(s) {
      const t = String(s || "").trim();
      return t ? t.split(/\s+/).length : 0;
    },
    clamp01(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) return 0;
      return n < 0 ? 0 : (n > 1 ? 1 : n);
    }
  };

  const DISPOSITIONS = ["pending", "confirmed", "false_positive", "needs_follow_up", "escalated", "resolved"];
  const SEVERITIES = ["", "low", "medium", "high", "critical"];

  function defaultReview() {
    return {
      reviewer: "",
      disposition: "pending",
      owner: "",
      severity: "",
      follow_up_action: "",
      reviewed_at: "",
      notes: ""
    };
  }

  function normalizeReview(r) {
    const d = defaultReview();
    if (!r || typeof r !== "object") return d;
    const disp = String(r.disposition || "pending").toLowerCase();
    const sev = String(r.severity || "").toLowerCase();
    return {
      reviewer: String(r.reviewer || ""),
      disposition: DISPOSITIONS.includes(disp) ? disp : "pending",
      owner: String(r.owner || ""),
      severity: SEVERITIES.includes(sev) ? sev : "",
      follow_up_action: String(r.follow_up_action || ""),
      reviewed_at: String(r.reviewed_at || ""),
      notes: String(r.notes || "")
    };
  }

  function isDriftedRaw(t) {
    if (!t) return false;
    return (Number(t.drift_score) >= 0.35) ||
      t.status === "failed" || t.status === "blocked" ||
      t.gate_verdict === "HOLD" || t.gate_verdict === "BLOCK";
  }

  function dispositionOf(t) {
    return (t && t.review && t.review.disposition) ? t.review.disposition : "pending";
  }

  function isNeedsReview(t) {
    return isDriftedRaw(t) && ["pending", "needs_follow_up", "escalated"].includes(dispositionOf(t));
  }

  function isReviewedSuccess(t) {
    return isDriftedRaw(t) && ["confirmed", "false_positive", "resolved"].includes(dispositionOf(t));
  }

  function turnWords(t) {
    if (!t) return 0;
    const w = Number(t.words);
    if (w > 0) return w;
    return U.countWords(t.raw_text || t.excerpt || t.summary || "");
  }

  function turnTokens(t) {
    if (!t) return 0;
    const k = Number(t.est_tokens);
    if (k > 0) return k;
    const a = Number(t.actual_tokens);
    if (a > 0) return a;
    return Math.round(turnWords(t) * 1.33);
  }

  function effectiveSeverity(t) {
    if (t && t.review && t.review.severity) return t.review.severity;
    if (t && t.severity) return t.severity;
    if (isDriftedRaw(t)) {
      const s = Number(t.drift_score) || 0;
      if (s >= 0.85) return "critical";
      if (s >= 0.7) return "high";
      if (s >= 0.55) return "medium";
      return "low";
    }
    return "";
  }

  function severityRank(t) {
    const s = effectiveSeverity(t);
    return { critical: 4, high: 3, medium: 2, low: 1 }[s] || 0;
  }

  function computeMetrics(data) {
    const turns = (data && data.turns) || [];
    let words = 0, tokens = 0;
    const rawDrift = [];
    let pending = 0, confirmed = 0, falsePositive = 0, resolved = 0, escalated = 0, needsFollowUp = 0;
    const needsReview = [];

    turns.forEach(t => {
      words += turnWords(t);
      tokens += turnTokens(t);
      if (isDriftedRaw(t)) {
        rawDrift.push(t);
        const d = dispositionOf(t);
        if (d === "pending") pending++;
        else if (d === "confirmed") confirmed++;
        else if (d === "false_positive") falsePositive++;
        else if (d === "resolved") resolved++;
        else if (d === "escalated") escalated++;
        else if (d === "needs_follow_up") needsFollowUp++;
        if (["pending", "needs_follow_up", "escalated"].includes(d)) needsReview.push(t);
      }
    });

    const anns = (data && data.outer_annotations) || [];
    const openCount = anns.filter(a => a.status === "open").length;
    const n = turns.length || 1;
    const inner = (data && data.inner_nodes) || [];
    const sm = (data && data.summary_metrics) || {};
    const toolNames = (Array.isArray(sm.tool_names) && sm.tool_names.length)
      ? sm.tool_names
      : [...new Set(inner.filter(x => x.node_type === "tool_call").map(x => x.label || x.node_id))];
    const topicNames = (Array.isArray(sm.topic_names) && sm.topic_names.length)
      ? sm.topic_names
      : [...new Set(anns.filter(a => a.category === "topic").map(a => a.label))];

    const rawCount = rawDrift.length;
    return {
      turns: turns.length,
      words,
      tokens,
      rawDrift,
      needsReview,
      pending,
      confirmed,
      falsePositive,
      resolved,
      escalated,
      needsFollowUp,
      openFollowUps: needsFollowUp + escalated,
      rawDriftRatio: Math.round((rawCount / n) * 100),
      unresolvedRatio: Math.round((needsReview.length / n) * 100),
      successRatio: Math.round(((turns.length - needsReview.length) / n) * 100),
      reviewCoverage: rawCount ? Math.round(((rawCount - pending) / rawCount) * 100) : 100,
      confirmedRate: rawCount ? Math.round((confirmed / rawCount) * 100) : 0,
      falsePositiveRate: rawCount ? Math.round((falsePositive / rawCount) * 100) : 0,
      escalationRate: rawCount ? Math.round((escalated / rawCount) * 100) : 0,
      openCount,
      inProcessRatio: Math.round((openCount / n) * 100),
      toolNames,
      topicNames
    };
  }

  function normalizeData(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("JSON root must be an object.");
    }
    const src = JSON.parse(JSON.stringify(raw));
    const warnings = [];
    const data = {
      graph_metadata: (src.graph_metadata && typeof src.graph_metadata === "object") ? src.graph_metadata : {},
      summary_metrics: (src.summary_metrics && typeof src.summary_metrics === "object") ? src.summary_metrics : {},
      turns: Array.isArray(src.turns) ? src.turns : [],
      inner_nodes: Array.isArray(src.inner_nodes) ? src.inner_nodes : [],
      chords: Array.isArray(src.chords) ? src.chords : [],
      outer_annotations: Array.isArray(src.outer_annotations) ? src.outer_annotations : []
    };

    const meta = data.graph_metadata;
    meta.title = meta.title || "One chat, as a graph";
    meta.thread_id = meta.thread_id || ("thread-" + Date.now());
    meta.version = meta.version || "v28";
    meta.generated_at = meta.generated_at || new Date().toISOString();
    meta.use_case = meta.use_case || "general";
    if (!meta.layout || typeof meta.layout !== "object") {
      meta.layout = { start_angle_deg: 215, end_angle_deg: 145, theme: "ciat_ferrari" };
    }

    const n = data.turns.length;
    let summaryFallbackTurns = 0;

    data.turns = data.turns.map((t, i) => {
      const tt = (t && typeof t === "object") ? t : {};
      const idx = Number(tt.turn_index) > 0 ? Number(tt.turn_index) : i + 1;
      const out = { ...tt, turn_index: idx };

      out.actor = String(tt.actor || "").toLowerCase();
      if (out.actor === "assistant" || out.actor === "ai" || out.actor === "bot" || out.actor === "model") out.actor = "agent";
      if (out.actor !== "human" && out.actor !== "agent") out.actor = (i % 2 === 0) ? "human" : "agent";

      if (!out.summary) out.summary = tt.excerpt || tt.raw_text || "(no summary)";
      if (typeof out.angle_deg !== "number" || !isFinite(out.angle_deg)) {
        out.angle_deg = 215 + (n > 1 ? i * (290 / (n - 1)) : 0);
      }

      const rawText = tt.raw_text || tt.excerpt || tt.summary || "";
      let w = Number(tt.words);
      if (!(w > 0)) {
        w = U.countWords(rawText);
        if (!tt.raw_text && tt.excerpt === undefined) summaryFallbackTurns++;
      }
      out.words = w;

      let tok = Number(tt.est_tokens ?? tt.tokens);
      if (!(tok > 0)) tok = Math.round(w * 1.33);
      out.est_tokens = tok;

      out.drift_score = U.clamp01(tt.drift_score);
      out.drift_reason = String(tt.drift_reason || "");
      out.expected_context = String(tt.expected_context || "");
      out.actual_context = String(tt.actual_context || "");
      out.recovery_action = String(tt.recovery_action || "");
      out.drift_type = String(tt.drift_type || "");
      out.severity = String(tt.severity || "").toLowerCase();
      out.resolved_at_turn = Number(tt.resolved_at_turn) > 0 ? Number(tt.resolved_at_turn) : null;
      out.attachments = Array.isArray(tt.attachments)
        ? tt.attachments.map(a => {
            if (typeof a === "string") return a;
            if (a && typeof a === "object") return String(a.label || a.name || a.file || JSON.stringify(a));
            return String(a);
          })
        : [];

      const hasDriftFields = !!(out.drift_reason || out.expected_context || out.actual_context || out.recovery_action);
      let drifted = isDriftedRaw(out);
      if (!drifted && hasDriftFields) {
        out.drift_score = Math.max(out.drift_score, 0.5);
        drifted = true;
        warnings.push(`Turn ${idx}: drift fields present without a drift flag — treated as drifted.`);
        if (!out.status || out.status === "success") out.status = "failed";
        if (!out.gate_verdict || out.gate_verdict === "PASS") out.gate_verdict = "HOLD";
      }

      if (!out.status) out.status = drifted ? "failed" : "success";
      if (!out.gate_verdict) out.gate_verdict = drifted ? (out.drift_score >= 0.75 ? "BLOCK" : "HOLD") : "PASS";

      if (drifted) {
        if (!out.severity) out.severity = effectiveSeverity(out);
        if (!out.drift_type) out.drift_type = "other";
      } else {
        out.severity = "";
        out.drift_type = "";
      }

      out.review = normalizeReview(tt.review);
      if (CIAT.persistence && CIAT.persistence.getReview) {
        const local = CIAT.persistence.getReview(meta.thread_id, idx);
        if (local) out.review = normalizeReview(local);
      }
      return out;
    });

    if (summaryFallbackTurns > 0) {
      warnings.push(`Token estimate for ${summaryFallbackTurns} turn(s) used summary text because "raw_text"/"excerpt"/"words" were missing.`);
    }

    data.turns.sort((a, b) => a.turn_index - b.turn_index);

    data.inner_nodes = data.inner_nodes.map((nd, i) => {
      const o = (nd && typeof nd === "object") ? nd : {};
      const id = String(o.node_id || ("node_" + (i + 1)));
      return {
        ...o,
        node_id: id,
        node_type: String(o.node_type || "text"),
        label: String(o.label || id),
        radius_ratio: Number(o.radius_ratio) > 0 ? Number(o.radius_ratio) : 0.55,
        angle_deg: Number(o.angle_deg) || 0,
        call_count: Number(o.call_count) || 0
      };
    });

    data.chords = data.chords.map(c => {
      const o = (c && typeof c === "object") ? c : {};
      return {
        ...o,
        source_id: String(o.source_id || ""),
        target_id: String(o.target_id || ""),
        relation: String(o.relation || "related"),
        status: String(o.status || "success")
      };
    }).filter(c => c.source_id && c.target_id);

    data.outer_annotations = data.outer_annotations.map((a, i) => {
      const o = (a && typeof a === "object") ? a : {};
      return {
        ...o,
        annotation_id: String(o.annotation_id || ("ann_" + (i + 1))),
        category: String(o.category || "topic").toLowerCase(),
        status: String(o.status || "open").toLowerCase(),
        label: String(o.label || ""),
        turn_index: Number(o.turn_index) > 0 ? Number(o.turn_index) : null
      };
    });

    if (Array.isArray(src.turns) && src.turns.length === 0) {
      warnings.push('The "turns" array is empty.');
    }
    return { data, warnings };
  }

  function repairJsonText(text, forcedEscapes = new Set()) {
    let out = "";
    let inString = false;
    let escaped = false;
    const stack = [];
    const closingQuotes = [];

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];

      if (!inString) {
        if (ch === '"') inString = true;
        if (ch === "{" || ch === "[") stack.push(ch);
        else if (ch === "}" && stack[stack.length - 1] === "{") stack.pop();
        else if (ch === "]" && stack[stack.length - 1] === "[") stack.pop();
        out += ch;
        continue;
      }

      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }

      if (ch === "\\") {
        out += ch;
        escaped = true;
        continue;
      }

      if (ch === "\r") continue;
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }

      if (ch === '"') {
        let j = i + 1;
        while (j < text.length && /\s/.test(text[j])) j++;
        const next = text[j];
        const closesString = next === ":" || next === "," || next === "}" || next === "]" || j === text.length;
        if (closesString && !forcedEscapes.has(i)) {
          closingQuotes.push({ outputIndex: out.length, sourceIndex: i });
          inString = false;
          out += ch;
        } else {
          out += '\\"';
        }
        continue;
      }

      out += ch;
    }

    if (inString) out += '"';
    while (stack.length) {
      out += stack.pop() === "{" ? "}" : "]";
    }
    return { text: out, closingQuotes };
  }

  function attachParseWarnings(raw, warnings) {
    Object.defineProperty(raw, "__ciatParseWarnings", {
      value: warnings,
      enumerable: false
    });
    return raw;
  }

  function stripTrailingCommas(text) {
    let out = "";
    let inString = false;
    let escaped = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        out += ch;
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      if (ch === ",") {
        let j = i + 1;
        while (j < text.length && /\s/.test(text[j])) j++;
        if (text[j] === "}" || text[j] === "]") continue;
      }
      out += ch;
    }
    return out;
  }

  function parseLoose(raw) {
    let s = (raw || "").replace(/^\uFEFF/, "").replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
    if (!s) throw new Error("Paste JSON output first.");
    if (/^ROLE:/i.test(s) || /^#\s*CIAT Thread Observability/i.test(s)) {
      throw new Error("That looks like the prompt text, not the JSON output.");
    }

    s = s.replace(/^[\s\S]*?```(?:json)?\s*/i, m => (m.includes("```") ? "" : m)).replace(/\s*```[\s\S]*$/i, "").trim();
    const a = s.indexOf("{");
    const closingBrace = s.lastIndexOf("}");
    if (a === -1) throw new Error("No valid JSON object {...} found.");
    const sliced = s.slice(a, closingBrace > a ? closingBrace + 1 : undefined);

    try {
      return JSON.parse(sliced);
    } catch (_) {
      const forcedEscapes = new Set();
      let repaired;
      for (let attempt = 0; attempt < 128; attempt++) {
        const result = repairJsonText(sliced, forcedEscapes);
        repaired = result.text;
        try {
          return attachParseWarnings(JSON.parse(repaired), [
            "The JSON had formatting errors; the graph was recovered with automatic repairs."
          ]);
        } catch (e) {
          try {
            return attachParseWarnings(JSON.parse(stripTrailingCommas(repaired)), [
              "The JSON had formatting errors; the graph was recovered with automatic repairs."
            ]);
          } catch (_) {}
          const positionMatch = /position (\d+)/i.exec(e.message || "");
          const errorPosition = positionMatch ? Number(positionMatch[1]) : repaired.length;
          const ambiguousQuote = result.closingQuotes
            .filter(quote => quote.outputIndex < errorPosition && !forcedEscapes.has(quote.sourceIndex))
            .pop();
          if (!ambiguousQuote) break;
          forcedEscapes.add(ambiguousQuote.sourceIndex);
        }
      }

      const fallback = {
        graph_metadata: { title: "Partially recovered JSON graph" },
        summary_metrics: {},
        turns: [],
        inner_nodes: [],
        chords: [],
        outer_annotations: []
      };
      return attachParseWarnings(fallback, [
        "The JSON could not be fully parsed. A partial graph was rendered; the original input remains available for editing."
      ]);
    }
  }

  CIAT.model = {
    DISPOSITIONS,
    defaultReview,
    normalizeReview,
    isDriftedRaw,
    dispositionOf,
    isNeedsReview,
    isReviewedSuccess,
    turnWords,
    turnTokens,
    effectiveSeverity,
    severityRank,
    computeMetrics,
    normalizeData,
    parseLoose
  };
})();
