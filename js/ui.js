(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  function getFilterState() {
    const q = (document.getElementById("searchInput")?.value || "").toLowerCase().trim();
    const actor = document.getElementById("actorFilter")?.value || "all";
    const status = document.getElementById("statusFilter")?.value || "all";
    const active = !!(q || actor !== "all" || status !== "all");
    return { q, actor, status, active };
  }

  function getFilteredTurns(turns) {
    const f = getFilterState();
    return (turns || []).filter(t => {
      const hay = [
        t.summary, t.excerpt, t.drift_reason, t.expected_context, t.actual_context,
        t.recovery_action, t.drift_type, t.review?.notes, t.review?.follow_up_action,
        t.review?.reviewer, t.review?.owner, String(t.turn_index)
      ].join(" ").toLowerCase();
      const matchSearch = !f.q || hay.includes(f.q);
      const matchActor = f.actor === "all" || t.actor === f.actor;

      const raw = CIAT.model.isDriftedRaw(t);
      const disp = CIAT.model.dispositionOf(t);
      const needsReview = CIAT.model.isNeedsReview(t);
      let matchStatus = true;
      if (f.status === "needs_review") matchStatus = needsReview;
      else if (f.status === "raw_drift") matchStatus = raw;
      else if (f.status === "confirmed") matchStatus = disp === "confirmed";
      else if (f.status === "false_positive") matchStatus = disp === "false_positive";
      else if (f.status === "resolved") matchStatus = disp === "resolved";
      else if (f.status === "escalated") matchStatus = disp === "escalated";
      else if (f.status === "aligned") matchStatus = !raw;

      return matchSearch && matchActor && matchStatus;
    });
  }

  function statusPillClass(status) {
    const s = String(status || "open").toLowerCase();
    if (s === "accepted" || s === "accepted_by_default" || s === "passed") return "green";
    if (s === "rejected" || s === "blocked") return "red";
    if (s === "deferred" || s === "reduced" || s === "open") return "blue";
    return "neutral";
  }

  function dispositionLabel(t) {
    if (!CIAT.model.isDriftedRaw(t)) return "Aligned";
    const d = CIAT.model.dispositionOf(t);
    return {
      pending: "Needs review",
      confirmed: "Confirmed",
      false_positive: "False positive",
      needs_follow_up: "Needs follow-up",
      escalated: "Escalated",
      resolved: "Resolved"
    }[d] || "Needs review";
  }

  function dispositionPillClass(t) {
    if (!CIAT.model.isDriftedRaw(t)) return "neutral";
    const d = CIAT.model.dispositionOf(t);
    if (["pending", "needs_follow_up", "escalated"].includes(d)) return "red";
    if (["confirmed", "resolved"].includes(d)) return "green";
    if (d === "false_positive") return "blue";
    return "neutral";
  }

  function renderKPIs(m) {
    const grid = document.getElementById("kpiGrid");
    if (!grid) return;
    grid.innerHTML = "";
    const kpis = [
      ["Turns", m.turns, "Total conversation turns."],
      ["Est. Tokens", U.fmtNum(m.tokens), "Sum of estimated tokens (~1.33× words)."],
      ["Raw Drift", `${m.rawDrift.length} · ${m.rawDriftRatio}%`, "Turns ever flagged as drifted/failed."],
      ["Needs Review", `${m.needsReview.length} · ${m.unresolvedRatio}%`, "Raw drift with pending, needs_follow_up, or escalated disposition."],
      ["Review Coverage", m.reviewCoverage + "%", "Raw drift turns no longer pending."],
      ["Confirmed", m.confirmedRate + "%", "Confirmed drift / raw drift."],
      ["False Positive", m.falsePositiveRate + "%", "False positives / raw drift."],
      ["Escalated", m.escalationRate + "%", "Escalated / raw drift."],
      ["Open Follow-ups", m.openFollowUps, "needs_follow_up + escalated."],
      ["Success Ratio", m.successRatio + "%", "Turns not in needs-review / all turns."]
    ];
    kpis.forEach(k => {
      const box = U.createEl("div", "kpi");
      box.title = k[2];
      box.appendChild(U.createEl("span", "", k[0]));
      const val = U.createEl("strong", "", String(k[1]));
      box.appendChild(val);
      grid.appendChild(box);
    });
  }

  function renderChips(elId, items, emptyMsg) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = "";
    const arr = Array.isArray(items) ? items : [];
    if (arr.length) arr.forEach(t => el.appendChild(U.createEl("span", "chip", String(t))));
    else el.appendChild(U.createEl("span", "chip", emptyMsg));
  }

  function renderNeedsReview(filteredTurns) {
    const list = document.getElementById("needsReviewList");
    const summary = document.getElementById("reviewQueueSummary");
    if (!list) return;
    list.innerHTML = "";
    const queue = (filteredTurns || []).filter(CIAT.model.isNeedsReview);
    queue.sort((a, b) => {
      const sr = CIAT.model.severityRank(b) - CIAT.model.severityRank(a);
      if (sr !== 0) return sr;
      const sd = (Number(b.drift_score) || 0) - (Number(a.drift_score) || 0);
      if (sd !== 0) return sd;
      return a.turn_index - b.turn_index;
    });

    if (summary) {
      summary.textContent = queue.length
        ? `${queue.length} turn(s) need review after current filters.`
        : "No turns need review under current filters.";
    }
    if (!queue.length) {
      list.appendChild(U.createEl("div", "prompt-hint", "Nothing in the needs-review queue."));
      return;
    }

    queue.forEach(t => {
      const row = U.createEl("div", "t-item");
      row.tabIndex = 0;
      row.setAttribute("role", "button");
      const left = U.createEl("div", "");
      left.appendChild(U.createEl("div", "t-item-title", `Turn #${t.turn_index}: ${t.summary || "Drift"}`));
      const sev = CIAT.model.effectiveSeverity(t);
      left.appendChild(U.createEl("div", "t-item-meta", `${t.actor} · ${t.drift_type || "drift"} · sev=${sev || "-"} · score=${Number(t.drift_score || 0).toFixed(2)} · ${CIAT.model.dispositionOf(t)}`));
      row.appendChild(left);
      row.appendChild(U.createEl("span", `pill ${dispositionPillClass(t)}`, dispositionLabel(t)));
      row.onclick = () => CIAT.inspector.selectTurn(t, { scroll: true });
      row.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); CIAT.inspector.selectTurn(t, { scroll: true }); }
      };
      list.appendChild(row);
    });
  }

  function renderTimeline(filteredTurns) {
    const list = document.getElementById("timelineList");
    if (!list) return;
    list.innerHTML = "";
    if (!filteredTurns || !filteredTurns.length) {
      list.appendChild(U.createEl("div", "prompt-hint", "No turns match the current filters."));
      return;
    }
    filteredTurns.forEach(t => {
      const needsReview = CIAT.model.isNeedsReview(t);
      const reviewed = CIAT.model.isReviewedSuccess(t);
      const item = U.createEl("div", "timeline-item" + (CIAT.state.selectedTurnIndex === t.turn_index ? " selected-turn" : ""));
      item.tabIndex = 0;
      item.setAttribute("role", "button");

      let markerClass = "marker-agent";
      if (t.actor === "human") markerClass = "marker-human";
      if (needsReview) markerClass = "marker-drifted";
      else if (reviewed) markerClass = "marker-reviewed";
      item.appendChild(U.createEl("div", `timeline-marker ${markerClass}`, String(t.turn_index)));

      const content = U.createEl("div", "timeline-content");
      const header = U.createEl("div", "timeline-header");
      header.appendChild(U.createEl("span", "timeline-actor", t.actor));
      const pills = U.createEl("div", "timeline-pills");
      pills.appendChild(U.createEl("span", `pill ${dispositionPillClass(t)}`, dispositionLabel(t)));
      if (CIAT.model.isDriftedRaw(t)) {
        const sev = CIAT.model.effectiveSeverity(t);
        if (sev) pills.appendChild(U.createEl("span", "pill neutral", sev));
        if (t.drift_type && t.drift_type !== "other") pills.appendChild(U.createEl("span", "pill neutral", t.drift_type));
      }
      header.appendChild(pills);
      content.appendChild(header);

      content.appendChild(U.createEl("div", `timeline-text ${needsReview ? "drift-crossed" : ""}`, t.summary || ""));
      item.appendChild(content);

      item.onclick = () => CIAT.inspector.selectTurn(t, { scroll: true });
      item.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); CIAT.inspector.selectTurn(t, { scroll: true }); }
      };
      list.appendChild(item);
    });
  }

  function renderTelemetry(data, m, filteredTurns) {
    const list = document.getElementById("telemetryList");
    if (!list) return;
    list.innerHTML = "";
    const visibleSet = new Set((filteredTurns || []).map(t => t.turn_index));
    const f = getFilterState();
    const items = [];

    m.rawDrift.forEach(t => {
      if (f.active && !visibleSet.has(t.turn_index)) return;
      items.push({
        title: `Turn #${t.turn_index}: ${t.summary || "Drift"}`,
        meta: `Turn ${t.turn_index} · ${t.actor} · ${t.drift_type || "drift"} · sev=${CIAT.model.effectiveSeverity(t) || "-"} · score=${Number(t.drift_score || 0).toFixed(2)} · ${CIAT.model.dispositionOf(t)}`,
        status: dispositionLabel(t).toUpperCase(),
        cls: dispositionPillClass(t),
        fn: () => CIAT.inspector.selectTurn(t, { scroll: true })
      });
    });

    (data.outer_annotations || []).filter(a => a.category !== "topic").forEach(a => {
      if (f.active && a.turn_index !== null && a.turn_index !== undefined && !visibleSet.has(a.turn_index)) return;
      items.push({
        title: a.label || "",
        meta: `Turn ${a.turn_index ?? "?"} · ${a.category || "item"}`,
        status: String(a.status || "open").toUpperCase(),
        cls: statusPillClass(a.status),
        fn: () => CIAT.inspector.inspectAnnotation(a, true)
      });
    });

    if (!items.length) {
      list.appendChild(U.createEl("div", "prompt-hint", "No decisions, gates, questions, or drift logged under current filters."));
      return;
    }
    items.forEach(item => {
      const row = U.createEl("div", "t-item");
      row.tabIndex = 0;
      row.setAttribute("role", "button");
      const left = U.createEl("div", "");
      left.appendChild(U.createEl("div", "t-item-title", item.title));
      left.appendChild(U.createEl("div", "t-item-meta", item.meta));
      row.appendChild(left);
      row.appendChild(U.createEl("span", `pill ${item.cls}`, item.status));
      row.onclick = item.fn;
      row.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); item.fn(); }
      };
      list.appendChild(row);
    });
  }

  function renderTable(filteredTurns) {
    const wrap = document.getElementById("tableView");
    if (!wrap) return;
    wrap.innerHTML = "";
    if (!filteredTurns || !filteredTurns.length) {
      wrap.appendChild(U.createEl("div", "prompt-hint", "No turns to display."));
      return;
    }
    const table = U.createEl("table", "data-table");
    table.appendChild(U.createEl("caption", "", "Filtered turn data"));
    const thead = U.createEl("thead", "");
    const hr = U.createEl("tr", "");
    ["#", "Actor", "Disposition", "Severity", "Drift", "Words", "~Tokens", "Reviewer", "Summary"].forEach(h => hr.appendChild(U.createEl("th", "", h)));
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = U.createEl("tbody", "");
    filteredTurns.forEach(t => {
      const tr = U.createEl("tr", "");
      tr.tabIndex = 0;
      tr.setAttribute("role", "button");
      tr.appendChild(U.createEl("td", "", String(t.turn_index)));
      tr.appendChild(U.createEl("td", "", t.actor));
      tr.appendChild(U.createEl("td", "", dispositionLabel(t)));
      tr.appendChild(U.createEl("td", "", CIAT.model.effectiveSeverity(t) || ""));
      tr.appendChild(U.createEl("td", "", CIAT.model.isDriftedRaw(t) ? Number(t.drift_score || 0).toFixed(2) : ""));
      tr.appendChild(U.createEl("td", "", String(CIAT.model.turnWords(t))));
      tr.appendChild(U.createEl("td", "", String(CIAT.model.turnTokens(t))));
      tr.appendChild(U.createEl("td", "", t.review?.reviewer || ""));
      tr.appendChild(U.createEl("td", "", t.summary || ""));
      tr.onclick = () => CIAT.inspector.selectTurn(t, { scroll: true });
      tr.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); CIAT.inspector.selectTurn(t, { scroll: true }); }
      };
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
  }

  function toggleTableView() {
    const wrap = document.getElementById("tableView");
    const btn = document.getElementById("tableToggleBtn");
    if (!wrap || !btn) return;
    const open = wrap.style.display !== "block";
    wrap.style.display = open ? "block" : "none";
    btn.textContent = open ? "Hide Table" : "Show Table";
    btn.classList.toggle("active-filter", open);
    if (open && CIAT.state.currentData) renderTable(getFilteredTurns(CIAT.state.currentData.turns || []));
  }

  function renderSavedThreads() {
    const list = document.getElementById("savedList");
    if (!list) return;
    list.innerHTML = "";
    const saved = (CIAT.state && CIAT.state.savedThreads) || [];
    if (!saved.length) {
      list.appendChild(U.createEl("div", "prompt-hint", "No saved threads yet. Save the current thread to keep it in this browser."));
      return;
    }
    saved.forEach(s => {
      const row = U.createEl("div", "t-item");
      const left = U.createEl("div", "");
      left.appendChild(U.createEl("div", "t-item-title", s.label));
      const turnsCount = (s.data && s.data.turns) ? s.data.turns.length : 0;
      left.appendChild(U.createEl("div", "t-item-meta", `Saved ${new Date(s.savedAt).toLocaleString()} · ${turnsCount} turns`));
      row.appendChild(left);
      const btns = U.createEl("div", "btn-row m-0");
      const loadBtn = U.createEl("button", "primary small-btn", "Load");
      loadBtn.type = "button";
      loadBtn.onclick = e => { e.stopPropagation(); CIAT.persistence.loadSavedThread(s.id); };
      const delBtn = U.createEl("button", "small-btn", "Delete");
      delBtn.type = "button";
      delBtn.onclick = e => { e.stopPropagation(); CIAT.persistence.deleteSavedThread(s.id); };
      btns.appendChild(loadBtn);
      btns.appendChild(delBtn);
      row.appendChild(btns);
      list.appendChild(row);
    });
  }

  function updateFilterSummary(total, filtered) {
    const el = document.getElementById("filterSummary");
    if (!el) return;
    const f = getFilterState();
    if (!f.active) el.textContent = `Showing all ${total} turn(s)`;
    else el.textContent = `Showing ${filtered} of ${total} turn(s)`;
  }

  CIAT.ui = {
    getFilterState,
    getFilteredTurns,
    statusPillClass,
    dispositionLabel,
    dispositionPillClass,
    renderKPIs,
    renderChips,
    renderNeedsReview,
    renderTimeline,
    renderTelemetry,
    renderTable,
    toggleTableView,
    renderSavedThreads,
    updateFilterSummary
  };
  window.toggleTableView = toggleTableView;
})();
