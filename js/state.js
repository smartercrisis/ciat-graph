(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  const STATE_KEY = "ciat.state.v28";
  const REVIEWS_KEY = "ciat.reviews.v28";
  const SAVED_KEY = "ciat.saved.v28";
  const SETTINGS_KEY = "ciat.settings.v28";

  const DEFAULT_SETTINGS = { offline: true, telemetry: false, byok: false };

  const state = {
    currentData: null,
    selectedTurnIndex: null,
    activeLayers: new Set(["topic", "decision", "gate", "question"]),
    view: { ...U.BASE_VIEW },
    savedThreads: [],
    reviews: {},
    settings: { ...DEFAULT_SETTINGS },
    lastTurnCoords: {},
    isPlaying: false,
    suppressClick: false,
    storageWarned: false,
    posthogLoaded: false,
    visibleTurnSet: null,
    activeTab: "load"
  };

  function loadSettings() {
    try {
      const raw = U.lsGet(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      state.settings = { ...DEFAULT_SETTINGS, ...(parsed && typeof parsed === "object" ? parsed : {}) };
    } catch (e) { state.settings = { ...DEFAULT_SETTINGS }; }
  }
  function saveSettings() {
    U.lsSet(SETTINGS_KEY, JSON.stringify(state.settings));
  }

  function loadReviews() {
    try {
      const raw = U.lsGet(REVIEWS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      state.reviews = (parsed && typeof parsed === "object") ? parsed : {};
    } catch (e) { state.reviews = {}; }
  }
  function persistReviews() {
    if (!U.lsSet(REVIEWS_KEY, JSON.stringify(state.reviews)) && !state.storageWarned) {
      state.storageWarned = true;
      setWarn("Browser storage is full — review changes may not persist.");
    }
  }
  function getReview(threadId, turnIndex) {
    if (!threadId) return null;
    const byThread = state.reviews[threadId];
    if (!byThread) return null;
    return byThread[String(turnIndex)] || null;
  }
  function setReview(threadId, turnIndex, review) {
    if (!threadId) return;
    if (!state.reviews[threadId]) state.reviews[threadId] = {};
    state.reviews[threadId][String(turnIndex)] = review;
    persistReviews();
    if (state.currentData && state.currentData.graph_metadata &&
        state.currentData.graph_metadata.thread_id === threadId) {
      const t = (state.currentData.turns || []).find(x => x.turn_index === Number(turnIndex));
      if (t) t.review = review;
      saveState();
    }
  }

  function saveState() {
    if (!state.currentData) { U.lsRemove(STATE_KEY); return; }
    const str = JSON.stringify({ data: state.currentData, activeTab: state.activeTab });
    if (!U.lsSet(STATE_KEY, str) && !state.storageWarned) {
      state.storageWarned = true;
      setWarn("Browser storage is full — auto-save is disabled for this session.");
    }
  }

  function restoreState() {
    const raw = U.lsGet(STATE_KEY);
    if (!raw) return false;
    try {
      const s = JSON.parse(raw);
      if (!s || !s.data) return false;
      const { data } = CIAT.model.normalizeData(s.data);
      state.currentData = data;
      const input = document.getElementById("jsonInput");
      if (input) input.value = JSON.stringify(data, null, 2);
      return true;
    } catch (e) { return false; }
  }

  function clearState() { U.lsRemove(STATE_KEY); }

  function loadSavedThreads() {
    try {
      const raw = U.lsGet(SAVED_KEY);
      state.savedThreads = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(state.savedThreads)) state.savedThreads = [];
    } catch (e) { state.savedThreads = []; }
    if (CIAT.ui && CIAT.ui.renderSavedThreads) CIAT.ui.renderSavedThreads();
    if (CIAT.compare && CIAT.compare.renderCompareSelectors) CIAT.compare.renderCompareSelectors();
  }

  function persistSavedThreads() {
    return U.lsSet(SAVED_KEY, JSON.stringify(state.savedThreads));
  }

  function saveCurrentThread() {
    if (!state.currentData) { setWarn("Nothing to save — load or render a thread first."); return; }
    const meta = state.currentData.graph_metadata || {};
    const label = `${meta.title || meta.thread_id || "Thread"} — ${new Date().toLocaleString()}`;
    const entry = {
      id: "s" + Date.now() + Math.random().toString(36).slice(2, 6),
      label,
      savedAt: new Date().toISOString(),
      data: JSON.parse(JSON.stringify(state.currentData))
    };
    state.savedThreads.unshift(entry);
    if (!persistSavedThreads()) {
      state.savedThreads.shift();
      setWarn("Could not save thread — browser storage quota exceeded.");
      return;
    }
    if (CIAT.ui && CIAT.ui.renderSavedThreads) CIAT.ui.renderSavedThreads();
    if (CIAT.compare && CIAT.compare.renderCompareSelectors) CIAT.compare.renderCompareSelectors();
    setStatus("Thread saved");
  }

  function loadSavedThread(id) {
    const s = state.savedThreads.find(x => x.id === id);
    if (!s) return;
    try {
      const { data } = CIAT.model.normalizeData(s.data);
      state.currentData = data;
      state.selectedTurnIndex = null;
      if (window.stopPlayback) window.stopPlayback();
      const input = document.getElementById("jsonInput");
      if (input) input.value = JSON.stringify(data, null, 2);
      window.drawDashboard(data, { resetView: true });
      window.renderValidation([], []);
      setErr("");
      if (CIAT.inspector && CIAT.inspector.resetInspectorDefault) CIAT.inspector.resetInspectorDefault();
      setStatus("Loaded saved thread");
    } catch (e) {
      setErr("Could not load saved thread: " + e.message);
    }
  }

  function deleteSavedThread(id) {
    if (!confirm("Delete this saved thread from this browser?")) return;
    state.savedThreads = state.savedThreads.filter(x => x.id !== id);
    persistSavedThreads();
    if (CIAT.ui && CIAT.ui.renderSavedThreads) CIAT.ui.renderSavedThreads();
    if (CIAT.compare && CIAT.compare.renderCompareSelectors) CIAT.compare.renderCompareSelectors();
    setStatus("Saved thread deleted");
  }

  function clearAllLocalData() {
    if (!confirm("Clear current thread, saved threads, review decisions, and settings from this browser?")) return;
    [STATE_KEY, REVIEWS_KEY, SAVED_KEY, SETTINGS_KEY].forEach(k => U.lsRemove(k));
    location.reload();
  }

  CIAT.state = state;
  CIAT.persistence = {
    STATE_KEY, REVIEWS_KEY, SAVED_KEY, SETTINGS_KEY,
    loadSettings, saveSettings,
    loadReviews, persistReviews, getReview, setReview,
    saveState, restoreState, clearState,
    loadSavedThreads, saveCurrentThread, loadSavedThread, deleteSavedThread,
    clearAllLocalData
  };
  window.saveCurrentThread = saveCurrentThread;
  window.clearAllLocalData = clearAllLocalData;
})();
