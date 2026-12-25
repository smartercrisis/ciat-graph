(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;
  const S = CIAT.state;

  let playTimer = null;

  function formatParseError(err, text) {
    const msg = err && err.message ? err.message : "JSON parse error";
    const m = /position (\d+)/i.exec(msg);
    if (!m || typeof text !== "string") return msg;
    const pos = Number(m[1]);
    const snippet = text.slice(Math.max(0, pos - 40), pos + 40).replace(/\s+/g, " ");
    return `${msg} (near: ${snippet})`;
  }

  function showTab(name) {
    S.activeTab = name;
    ["load", "review", "report"].forEach(t => {
      const btn = document.getElementById("tabBtn-" + t);
      const panel = document.getElementById("tab-" + t);
      const on = t === name;
      if (btn) btn.setAttribute("aria-selected", on ? "true" : "false");
      if (panel) panel.hidden = !on;
    });
  }

  function drawDashboard(data, opts = {}) {
    if (!data) return;
    S.currentData = data;
    const m = CIAT.model.computeMetrics(data);

    const meta = data.graph_metadata || {};
    document.getElementById("graphTitle").textContent = meta.title || "One chat, as a graph";
    document.getElementById("metaThread").textContent = "thread: " + (meta.thread_id || "-");
    document.getElementById("turnCounterBadge").textContent = (data.turns || []).length + " Turns";

    const badge = document.getElementById("driftStatusBadge");
    if (m.needsReview.length > 0) {
      badge.className = "pill red";
      badge.textContent = "NEEDS REVIEW: " + m.needsReview.length + " TURN(S)";
    } else if (m.rawDrift.length > 0) {
      badge.className = "pill green";
      badge.textContent = "REVIEWED: " + m.rawDrift.length + " DRIFT TURN(S)";
    } else {
      badge.className = "pill green";
      badge.textContent = "ALIGNMENT: NOMINAL";
    }

    const empty = document.getElementById("emptyState");
    const svg = document.getElementById("canvas");
    const miniBox = document.getElementById("minimapBox");
    if (empty) empty.style.display = "none";
    if (svg) svg.style.display = "block";
    if (miniBox) miniBox.style.display = "block";

    const filteredTurns = CIAT.ui.getFilteredTurns(data.turns || []);
    const f = CIAT.ui.getFilterState();
    S.visibleTurnSet = f.active ? new Set(filteredTurns.map(t => t.turn_index)) : null;

    CIAT.ui.renderKPIs(m);
    CIAT.ui.renderChips("toolsList", m.toolNames, "No tools logged");
    CIAT.ui.renderChips("topicsList", m.topicNames, "No topics logged");
    CIAT.ui.renderNeedsReview(filteredTurns);
    CIAT.ui.renderTimeline(filteredTurns);
    CIAT.ui.renderTelemetry(data, m, filteredTurns);
    CIAT.ui.updateFilterSummary((data.turns || []).length, filteredTurns.length);

    const wrap = document.getElementById("tableView");
    if (wrap && wrap.style.display === "block") CIAT.ui.renderTable(filteredTurns);

    if (opts.resetView) S.view = { ...U.BASE_VIEW };
    CIAT.graph.renderSVG(data, m, S.visibleTurnSet);
    CIAT.graph.applyViewBox();
    CIAT.graph.renderMinimap(data, m);
    CIAT.graph.updateMinimapViewport();

    updatePlaySlider();
    CIAT.persistence.saveState();
  }
  window.drawDashboard = drawDashboard;

  function renderRawObject(raw, sourceLabel = "Loaded") {
    setErr("");
    const val = CIAT.schema.validateGraph(raw);
    const { data, warnings } = CIAT.model.normalizeData(raw);
    const validationWarnings = val.errors.map(error => `${error} — rendering with fallback data.`);
    const parseWarnings = Array.isArray(raw.__ciatParseWarnings) ? raw.__ciatParseWarnings : [];
    const allWarnings = [...parseWarnings, ...val.warnings, ...validationWarnings, ...warnings];
    S.selectedTurnIndex = null;
    S.currentData = data;
    const input = document.getElementById("jsonInput");
    if (input && !parseWarnings.length) input.value = JSON.stringify(data, null, 2);
    U.renderValidation([], allWarnings);
    showWarnings(allWarnings);
    stopPlayback();
    drawDashboard(data, { resetView: true });
    if (CIAT.inspector && CIAT.inspector.resetInspectorDefault) CIAT.inspector.resetInspectorDefault();
    showTab("review");
    setStatus(parseWarnings.length ? "Rendered with recovery" : sourceLabel);
  }
  window.renderRawObject = renderRawObject;

  function handleRender() {
    setErr("");
    const input = document.getElementById("jsonInput");
    const text = input ? input.value : "";
    try {
      const raw = CIAT.model.parseLoose(text);
      renderRawObject(raw, "Rendered OK");
    } catch (e) {
      setErr(formatParseError(e, text));
      setStatus("Error");
    }
  }

  function handleSample() {
    const sample = CIAT.sample.repoSample || CIAT.sample.DEFAULT_DATA;
    setErr("");
    try {
      renderRawObject(sample, "Sample loaded");
    } catch (e) {
      setErr(e.message);
      setStatus("Error");
    }
  }

  function handleClear() {
    stopPlayback();
    S.currentData = null;
    S.selectedTurnIndex = null;
    S.visibleTurnSet = null;
    S.view = { ...U.BASE_VIEW };
    CIAT.persistence.clearState();

    const input = document.getElementById("jsonInput");
    if (input) input.value = "";
    const vList = document.getElementById("validationList");
    if (vList) vList.innerHTML = "";

    ["kpiGrid", "toolsList", "topicsList", "telemetryList", "timelineList", "needsReviewList", "tableView"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = "";
    });

    const wrap = document.getElementById("tableView");
    if (wrap) wrap.style.display = "none";
    const tbtn = document.getElementById("tableToggleBtn");
    if (tbtn) {
      tbtn.textContent = "Show Table";
      tbtn.classList.remove("active-filter");
    }
    const queueSummary = document.getElementById("reviewQueueSummary");
    if (queueSummary) queueSummary.textContent = "No data loaded.";

    const svg = document.getElementById("canvas");
    if (svg) { svg.innerHTML = ""; svg.style.display = "none"; }
    const mini = document.getElementById("minimap");
    if (mini) mini.innerHTML = "";
    const miniBox = document.getElementById("minimapBox");
    if (miniBox) miniBox.style.display = "none";
    const empty = document.getElementById("emptyState");
    if (empty) empty.style.display = "block";

    document.getElementById("graphTitle").textContent = "One chat, as a graph";
    document.getElementById("metaThread").textContent = "thread: -";
    document.getElementById("turnCounterBadge").textContent = "0 Turns";
    const badge = document.getElementById("driftStatusBadge");
    badge.className = "pill green";
    badge.textContent = "ALIGNMENT: NOMINAL";

    if (CIAT.inspector && CIAT.inspector.resetInspectorDefault) CIAT.inspector.resetInspectorDefault();
    setErr("");
    setWarn("");
    setStatus("Cleared");
    updatePlaySlider();
    CIAT.ui.updateFilterSummary(0, 0);
    showTab("load");
  }

  /* playback */
  function sortedTurns() {
    return (S.currentData && S.currentData.turns) ? S.currentData.turns : [];
  }
  function updatePlaySlider() {
    const slider = document.getElementById("playSlider");
    if (!slider) return;
    const turns = sortedTurns();
    slider.max = Math.max(1, turns.length);
    slider.disabled = !turns.length;
    if (!turns.length) { slider.value = 1; return; }
    const idx = turns.findIndex(t => t.turn_index === S.selectedTurnIndex);
    slider.value = idx >= 0 ? idx + 1 : 1;
  }
  function stopPlayback() {
    S.isPlaying = false;
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    const btn = document.getElementById("playBtn");
    if (btn) btn.textContent = "▶ Play";
  }
  window.stopPlayback = stopPlayback;

  function stepTurn(dir) {
    const turns = sortedTurns();
    if (!turns.length) return;
    let idx = turns.findIndex(t => t.turn_index === S.selectedTurnIndex);
    let next;
    if (idx === -1) next = dir > 0 ? 0 : turns.length - 1;
    else next = (idx + dir + turns.length) % turns.length;
    CIAT.inspector.selectTurn(turns[next], { scroll: false });
    updatePlaySlider();
  }
  function scrubTo(value) {
    const turns = sortedTurns();
    if (!turns.length) return;
    const i = Math.max(0, Math.min(turns.length - 1, Number(value) - 1));
    stopPlayback();
    if (turns[i]) CIAT.inspector.selectTurn(turns[i], { scroll: false });
    updatePlaySlider();
  }
  function advancePlayback() {
    const turns = sortedTurns();
    if (!turns.length) { stopPlayback(); return; }
    let idx = turns.findIndex(t => t.turn_index === S.selectedTurnIndex);
    if (idx === -1) idx = 0;
    else idx++;
    if (idx >= turns.length) { stopPlayback(); return; }
    CIAT.inspector.selectTurn(turns[idx], { scroll: false });
    updatePlaySlider();
  }
  function togglePlay() {
    if (S.isPlaying) { stopPlayback(); return; }
    const turns = sortedTurns();
    if (!turns.length) return;
    S.isPlaying = true;
    const btn = document.getElementById("playBtn");
    if (btn) btn.textContent = "⏸ Pause";
    if (S.selectedTurnIndex === null) advancePlayback();
    playTimer = setInterval(advancePlayback, 1800);
  }

  function toggleLayer(layer, btn) {
    if (S.activeLayers.has(layer)) {
      S.activeLayers.delete(layer);
      btn.classList.remove("active-filter");
    } else {
      S.activeLayers.add(layer);
      btn.classList.add("active-filter");
    }
    if (S.currentData) drawDashboard(S.currentData);
  }

  /* files / drop */
  function loadJsonText(text, label) {
    setErr("");
    try {
      const raw = CIAT.model.parseLoose(text);
      renderRawObject(raw, label || "Loaded JSON");
    } catch (e) {
      setErr(formatParseError(e, text));
      setStatus("Error");
    }
  }

  function readJsonFile(file) {
    file.text()
      .then(text => loadJsonText(text, "Loaded " + file.name))
      .catch(e => { setErr("Could not read file: " + e.message); setStatus("Error"); });
  }

  function setupFileAndDrop() {
    const input = document.getElementById("fileInput");
    if (input) {
      input.addEventListener("change", e => {
        const f = e.target.files && e.target.files[0];
        if (f) readJsonFile(f);
        input.value = "";
      });
    }
    ["jsonBox", "graphBox"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("dragover", e => { e.preventDefault(); el.classList.add("drag-over"); });
      el.addEventListener("dragleave", () => el.classList.remove("drag-over"));
      el.addEventListener("drop", e => {
        e.preventDefault();
        el.classList.remove("drag-over");
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) readJsonFile(f);
        else {
          const txt = e.dataTransfer ? e.dataTransfer.getData("text/plain") : "";
          if (txt) loadJsonText(txt, "Dropped JSON");
        }
      });
    });

    const packInput = document.getElementById("reviewPackInput");
    if (packInput) {
      packInput.addEventListener("change", e => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        f.text().then(text => {
          try {
            const raw = JSON.parse(text);
            CIAT.exports.importReviewPack(raw);
          } catch (err) {
            setErr("Review pack import failed: " + formatParseError(err, text));
          }
        }).catch(err => setErr("Review pack import failed: " + err.message));
        packInput.value = "";
      });
    }
  }

  function setupTabs() {
    ["load", "review", "report"].forEach(t => {
      const btn = document.getElementById("tabBtn-" + t);
      if (btn) btn.addEventListener("click", () => showTab(t));
    });
  }

  function setupFilters() {
    ["searchInput", "actorFilter", "statusFilter"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
        if (S.currentData) drawDashboard(S.currentData);
      });
    });
  }

  function syncPrivacyUI() {
    const offlineToggle = document.getElementById("offlineToggle");
    if (offlineToggle) offlineToggle.checked = !!S.settings.offline;
    CIAT.telemetry.syncTelemetryUI();
    CIAT.llm.syncByokState();
  }

  async function refreshOnlineResources() {
    if (S.settings.offline) {
      CIAT.schema.repoSchema = null;
      CIAT.sample.repoSample = null;
      await CIAT.prompt.loadPromptIntoView();
      return;
    }
    try {
      const sr = await fetch("schema.json", { cache: "no-store" });
      if (sr.ok) CIAT.schema.repoSchema = await sr.json();
    } catch (e) {}
    try {
      const sm = await fetch("sample-thread.json", { cache: "no-store" });
      if (sm.ok) CIAT.sample.repoSample = await sm.json();
    } catch (e) {}
    await CIAT.prompt.loadPromptIntoView();
  }

  async function setOfflineMode(offline) {
    S.settings.offline = !!offline;
    if (S.settings.offline) {
      S.settings.telemetry = false;
      S.settings.byok = false;
      CIAT.telemetry.optOut();
    }
    CIAT.persistence.saveSettings();
    syncPrivacyUI();
    await refreshOnlineResources();
    setStatus(S.settings.offline ? "Offline mode enabled" : "Online mode enabled");
  }

  function setupPrivacy() {
    const offlineToggle = document.getElementById("offlineToggle");
    if (offlineToggle) {
      offlineToggle.checked = !!S.settings.offline;
      offlineToggle.addEventListener("change", () => setOfflineMode(offlineToggle.checked));
    }
    const byokEnable = document.getElementById("byokEnable");
    if (byokEnable) {
      byokEnable.addEventListener("change", () => {
        if (S.settings.offline) {
          byokEnable.checked = false;
          return;
        }
        S.settings.byok = byokEnable.checked;
        CIAT.persistence.saveSettings();
        CIAT.llm.syncByokState();
      });
    }
    syncPrivacyUI();
  }

  function setupKeyboard() {
    document.addEventListener("keydown", e => {
      const t = e.target;
      const tag = (t && t.tagName ? t.tagName : "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) {
        if (e.key === "Escape") t.blur();
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        const s = document.getElementById("searchInput");
        if (s) s.focus();
      } else if (e.key === "f" || e.key === "F") {
        fitView();
      } else if (e.key === "+" || e.key === "=") {
        zoomAtCenter(1.2);
      } else if (e.key === "-" || e.key === "_") {
        zoomAtCenter(0.8);
      } else if (e.key === "Escape") {
        resetSelection();
      } else if (e.key === "ArrowRight") {
        stepTurn(1);
      } else if (e.key === "ArrowLeft") {
        stepTurn(-1);
      }
    });
  }

  async function bootApp() {
    CIAT.persistence.loadSettings();
    CIAT.persistence.loadReviews();
    CIAT.persistence.loadSavedThreads();

    setupTabs();
    setupFilters();
    setupPrivacy();
    CIAT.graph.initGraphInteractions();
    setupFileAndDrop();
    setupKeyboard();
    CIAT.telemetry.initTelemetry();
    CIAT.llm.syncByokState();

    await refreshOnlineResources();
    await CIAT.prompt.loadPromptIntoView();

    const params = new URLSearchParams(location.search);
    const threadUrl = params.get("thread");
    if (!S.settings.offline && threadUrl) {
      try {
        const r = await fetch(threadUrl, { cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const j = await r.json();
        renderRawObject(j, "Loaded thread from URL");
        return;
      } catch (e) {
        setWarn("Could not load ?thread=: " + e.message);
      }
    }

    if (CIAT.persistence.restoreState()) {
      drawDashboard(S.currentData, { resetView: true });
      if (CIAT.inspector && CIAT.inspector.resetInspectorDefault) CIAT.inspector.resetInspectorDefault();
      showTab("review");
      setStatus("Restored last session");
      return;
    }

    handleSample();
  }

  CIAT.app = {
    drawDashboard,
    renderRawObject,
    handleRender,
    handleSample,
    handleClear,
    stepTurn,
    scrubTo,
    togglePlay,
    stopPlayback,
    toggleLayer,
    updatePlaySlider,
    loadJsonText,
    readJsonFile,
    showTab,
    bootApp
  };
  window.handleRender = handleRender;
  window.handleSample = handleSample;
  window.handleClear = handleClear;
  window.stepTurn = stepTurn;
  window.togglePlay = togglePlay;
  window.scrubTo = scrubTo;
  window.toggleLayer = toggleLayer;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootApp);
  } else {
    bootApp();
  }
})();
