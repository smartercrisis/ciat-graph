(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;
  const NS = U.NS;

  function threadId() {
    const d = CIAT.state.currentData;
    return (d && d.graph_metadata && d.graph_metadata.thread_id) || "export";
  }

  function exportJSON() {
    const S = CIAT.state;
    if (!S.currentData) { alert("No data to export."); return; }
    const exportData = JSON.parse(JSON.stringify(S.currentData));
    exportData.graph_metadata = exportData.graph_metadata || {};
    exportData.graph_metadata.exported_at = new Date().toISOString();
    U.downloadBlob(JSON.stringify(exportData, null, 2), "application/json", `ciat-thread-${threadId()}.json`);
    setStatus("JSON exported");
  }

  function csvCell(v) {
    const s = String(v ?? "");
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCSV() {
    const S = CIAT.state;
    if (!S.currentData) { alert("No data to export."); return; }
    const data = S.currentData;
    const meta = data.graph_metadata || {};
    const headers = [
      "thread_id", "turn_index", "actor", "summary", "drift_score", "drift_type",
      "model_severity", "review_severity", "disposition", "reviewer", "owner",
      "follow_up_action", "reviewed_at", "notes"
    ];
    const rows = (data.turns || []).map(t => {
      const r = t.review || CIAT.model.defaultReview();
      return [
        meta.thread_id || "",
        t.turn_index,
        t.actor,
        t.summary || "",
        CIAT.model.isDriftedRaw(t) ? Number(t.drift_score || 0).toFixed(2) : "",
        t.drift_type || "",
        t.severity || "",
        r.severity || "",
        r.disposition || "pending",
        r.reviewer || "",
        r.owner || "",
        r.follow_up_action || "",
        r.reviewed_at || "",
        r.notes || ""
      ];
    });
    const csv = [headers, ...rows].map(r => r.map(csvCell).join(",")).join("\r\n");
    U.downloadBlob(csv, "text/csv", `ciat-thread-${threadId()}.csv`);
    setStatus("CSV exported");
  }

  function exportReviewPack() {
    const S = CIAT.state;
    if (!S.currentData) { alert("No data to export."); return; }
    const meta = S.currentData.graph_metadata || {};
    const reviews = {};
    (S.currentData.turns || []).forEach(t => {
      reviews[String(t.turn_index)] = t.review || CIAT.model.defaultReview();
    });
    const pack = {
      version: "v28",
      kind: "ciat-review-pack",
      thread_id: meta.thread_id || "",
      exported_at: new Date().toISOString(),
      reviews
    };
    U.downloadBlob(JSON.stringify(pack, null, 2), "application/json", `ciat-review-pack-${threadId()}.json`);
    setStatus("Review pack exported");
  }

  function importReviewPack(raw) {
    const S = CIAT.state;
    if (!S.currentData) { setErr("Load a thread before importing a review pack."); return; }
    if (!raw || raw.kind !== "ciat-review-pack" || !raw.reviews || typeof raw.reviews !== "object") {
      throw new Error("Not a valid CIAT review pack.");
    }
    const meta = S.currentData.graph_metadata || {};
    if (raw.thread_id && meta.thread_id && raw.thread_id !== meta.thread_id) {
      throw new Error(`Review pack thread_id "${raw.thread_id}" does not match current thread "${meta.thread_id}".`);
    }
    Object.keys(raw.reviews).forEach(key => {
      const idx = Number(key);
      if (!Number.isInteger(idx)) return;
      const turn = (S.currentData.turns || []).find(t => t.turn_index === idx);
      if (!turn) return;
      const review = CIAT.model.normalizeReview(raw.reviews[key]);
      CIAT.persistence.setReview(meta.thread_id, idx, review);
      turn.review = review;
    });
    window.drawDashboard(S.currentData);
    if (S.selectedTurnIndex !== null) {
      const fresh = (S.currentData.turns || []).find(t => t.turn_index === S.selectedTurnIndex);
      if (fresh) CIAT.inspector.inspectTurnPanel(fresh);
    }
    setStatus("Review pack imported");
  }

  function buildMarkdown() {
    const S = CIAT.state;
    const data = S.currentData;
    if (!data) return "";
    const m = CIAT.model.computeMetrics(data);
    const meta = data.graph_metadata || {};
    const lines = [];
    lines.push(`# CIAT Thread Report — ${meta.title || meta.thread_id || "Thread"}`);
    lines.push("");
    lines.push(`- Thread ID: \`${meta.thread_id || "-"}\``);
    lines.push(`- Version: ${meta.version || "v28"}`);
    lines.push(`- Use case: ${meta.use_case || "general"}`);
    lines.push(`- Generated: ${meta.generated_at || "-"}`);
    lines.push(`- Exported: ${new Date().toISOString()}`);
    lines.push("");
    lines.push("## Summary Metrics");
    lines.push("");
    lines.push(`- Turns: ${m.turns}`);
    lines.push(`- Est. Words: ${m.words}`);
    lines.push(`- Est. Tokens: ${m.tokens}`);
    lines.push(`- Raw Drift: ${m.rawDrift.length} (${m.rawDriftRatio}%)`);
    lines.push(`- Needs Review / Unresolved: ${m.needsReview.length} (${m.unresolvedRatio}%)`);
    lines.push(`- Review Coverage: ${m.reviewCoverage}%`);
    lines.push(`- Confirmed Rate: ${m.confirmedRate}%`);
    lines.push(`- False Positive Rate: ${m.falsePositiveRate}%
