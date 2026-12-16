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
    lines.push(`- False Positive Rate: ${m.falsePositiveRate}%`);
    lines.push(`- Escalation Rate: ${m.escalationRate}%`);
    lines.push(`- Open Follow-ups: ${m.openFollowUps}`);
    lines.push(`- Success Ratio: ${m.successRatio}%`);
    lines.push("");
    lines.push("## Drift & Review Log");
    lines.push("");
    if (!m.rawDrift.length) {
      lines.push("No drifted turns detected.");
    } else {
      lines.push("| Turn | Type | Model Sev | Review Sev | Disposition | Reviewer | Owner | Reviewed At | Recovery | Follow-up | Notes |");
      lines.push("|---|---|---|---|---|---|---|---|---|---|---|");
      m.rawDrift.forEach(t => {
        const r = t.review || CIAT.model.defaultReview();
        lines.push(`| ${t.turn_index} | ${U.mdCell(t.drift_type)} | ${U.mdCell(t.severity)} | ${U.mdCell(r.severity)} | ${U.mdCell(r.disposition)} | ${U.mdCell(r.reviewer)} | ${U.mdCell(r.owner)} | ${U.mdCell(r.reviewed_at)} | ${U.mdCell(t.recovery_action)} | ${U.mdCell(r.follow_up_action)} | ${U.mdCell(r.notes)} |`);
      });
    }
    lines.push("");
    lines.push("## Annotations");
    lines.push("");
    const anns = data.outer_annotations || [];
    if (!anns.length) {
      lines.push("No annotations.");
    } else {
      lines.push("| Category | Status | Turn | Label |");
      lines.push("|---|---|---|---|");
      anns.forEach(a => {
        lines.push(`| ${U.mdCell(a.category)} | ${U.mdCell(a.status)} | ${a.turn_index ?? "-"} | ${U.mdCell(a.label)} |`);
      });
    }
    lines.push("");
    lines.push("## Turns");
    lines.push("");
    lines.push("| # | Actor | Words | ~Tokens | Disposition | Summary |");
    lines.push("|---|---|---|---|---|---|");
    (data.turns || []).forEach(t => {
      lines.push(`| ${t.turn_index} | ${t.actor} | ${CIAT.model.turnWords(t)} | ${CIAT.model.turnTokens(t)} | ${CIAT.ui.dispositionLabel(t)} | ${U.mdCell(t.summary)} |`);
    });
    lines.push("");
    return lines.join("\n");
  }

  function exportMarkdown() {
    if (!CIAT.state.currentData) { alert("No data to export."); return; }
    U.downloadBlob(buildMarkdown(), "text/markdown", `ciat-thread-${threadId()}.md`);
    setStatus("Markdown exported");
  }

  function buildStandaloneSvg() {
    const S = CIAT.state;
    const svg = document.getElementById("canvas");
    if (!svg) return "";
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", NS);
    clone.setAttribute("width", String(S.view.w));
    clone.setAttribute("height", String(S.view.h));
    clone.setAttribute("viewBox", `${S.view.x} ${S.view.y} ${S.view.w} ${S.view.h}`);
    clone.removeAttribute("style");

    const styleEl = document.createElementNS(NS, "style");
    styleEl.textContent = `
      .svg-lbl { font: 600 22px Inter, Arial, sans-serif; fill: #ffffff; }
      .svg-num { font: 700 26px Inter, Arial, sans-serif; fill: #969696; }
      .svg-center-lbl { font: 700 24px Inter, Arial, sans-serif; fill: #ffffff; }
      .svg-center-sub { font: 500 18px Inter, Arial, sans-serif; fill: #969696; }
      .svg-badge { font: 800 22px Inter, Arial, sans-serif; fill: #f13a2c; }
      .svg-check { font: 800 20px Inter, Arial, sans-serif; fill: #03904a; }
    `;
    clone.insertBefore(styleEl, clone.firstChild);

    const bg = U.mkSvg("rect", {
      x: S.view.x, y: S.view.y, width: S.view.w, height: S.view.h,
      fill: "#181818"
    });
    clone.insertBefore(bg, styleEl.nextSibling);

    return new XMLSerializer().serializeToString(clone);
  }

  function exportSVG() {
    if (!CIAT.state.currentData) { alert("No data to export."); return; }
    U.downloadBlob(buildStandaloneSvg(), "image/svg+xml", `ciat-thread-${threadId()}.svg`);
    setStatus("SVG exported");
  }

  function exportPNG() {
    if (!CIAT.state.currentData) { alert("No data to export."); return; }
    setStatus("Generating PNG…");
    const svgStr = buildStandaloneSvg();
    const blob = new Blob([svgStr], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 1800;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#181818";
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        URL.revokeObjectURL(url);
        canvas.toBlob(b => {
          if (!b) { setStatus("PNG export failed"); return; }
          U.downloadBlob(b, "image/png", `ciat-thread-${threadId()}.png`);
          setStatus("PNG exported");
        }, "image/png");
      } catch (e) {
        URL.revokeObjectURL(url);
        setStatus("PNG export failed");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("PNG export failed");
    };
    img.src = url;
  }

  async function copyIssueTemplate() {
    const S = CIAT.state;
    const data = S.currentData;
    if (!data) { setWarn("Nothing to export — load or render a thread first."); return; }
    const m = CIAT.model.computeMetrics(data);
    const meta = data.graph_metadata || {};
    const lines = [];
    lines.push(`## CIAT Observability Report: ${meta.title || meta.thread_id || "Thread"}`);
    lines.push("");
    lines.push(`- Thread: \`${meta.thread_id || "-"}\` (${meta.version || "v28"})`);
    lines.push(`- Use case: ${meta.use_case || "general"}`);
    lines.push(`- Turns: ${m.turns} · Est. tokens: ${m.tokens}`);
    lines.push(`- Raw drift: ${m.rawDrift.length} (${m.rawDriftRatio}%) · Needs review: ${m.needsReview.length} (${m.unresolvedRatio}%)`);
    lines.push(`- Review coverage: ${m.reviewCoverage}% · Open follow-ups: ${m.openFollowUps}`);
    lines.push("");
    if (m.needsReview.length) {
      lines.push("### Needs Review");
      lines.push("");
      lines.push("| Turn | Type | Severity | Disposition | Expected | Actual | Recovery |");
      lines.push("|---|---|---|---|---|---|---|");
      m.needsReview.forEach(t => {
        lines.push(`| ${t.turn_index} | ${U.mdCell(t.drift_type)} | ${U.mdCell(CIAT.model.effectiveSeverity(t))} | ${U.mdCell(CIAT.model.dispositionOf(t))} | ${U.mdCell(t.expected_context)} | ${U.mdCell(t.actual_context)} | ${U.mdCell(t.recovery_action)} |`);
      });
      lines.push("");
    } else {
      lines.push("No turns need review.");
      lines.push("");
    }
    const blocked = (data.outer_annotations || []).filter(a => a.status === "blocked" || a.category === "gate");
    if (blocked.length) {
      lines.push("### Gates / Blocked Items");
      lines.push("");
      blocked.forEach(a => lines.push(`- Turn #${a.turn_index ?? "?"} · ${a.label} (${a.status})`));
      lines.push("");
    }
    const ok = await U.copyText(lines.join("\n"));
    setStatus(ok ? "GitHub issue template copied" : "Copy failed");
  }

  CIAT.exports = {
    exportJSON, exportCSV, exportReviewPack, importReviewPack,
    exportMarkdown, exportSVG, exportPNG, copyIssueTemplate,
    buildMarkdown, buildStandaloneSvg
  };
  window.exportJSON = exportJSON;
  window.exportCSV = exportCSV;
  window.exportReviewPack = exportReviewPack;
  window.exportMarkdown = exportMarkdown;
  window.exportSVG = exportSVG;
  window.exportPNG = exportPNG;
  window.copyIssueTemplate = copyIssueTemplate;
})();
