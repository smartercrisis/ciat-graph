(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  const POSTHOG_KEY = "phc_uA5UJyhYGzwXyuUsvtnpJfVLMhRFm4jiStGhq5UesWGJ";
  const POSTHOG_HOST = "https://us.i.posthog.com";

  function loadPosthog() {
    if (CIAT.state.posthogLoaded || window.posthog) return;
    CIAT.state.posthogLoaded = true;
    const s = document.createElement("script");
    s.async = true;
    s.src = POSTHOG_HOST + "/static/array.js";
    s.onload = () => {
      if (window.posthog && typeof window.posthog.init === "function") {
        window.posthog.init(POSTHOG_KEY, {
          api_host: POSTHOG_HOST,
          person_profiles: "identified_only"
        });
      }
    };
    document.head.appendChild(s);
  }

  function optOut() {
    if (window.posthog && typeof window.posthog.opt_out_capturing === "function") {
      try { window.posthog.opt_out_capturing(); } catch (e) {}
    }
  }

  function setTelemetryEnabled(enabled) {
    const S = CIAT.state;
    if (S.settings.offline) enabled = false;
    S.settings.telemetry = !!enabled;
    CIAT.persistence.saveSettings();
    if (enabled) loadPosthog();
    else optOut();
  }

  function syncTelemetryUI() {
    const S = CIAT.state;
    const cb = document.getElementById("telemetryToggle");
    if (!cb) return;
    const offline = !!S.settings.offline;
    cb.disabled = offline;
    if (offline) {
      cb.checked = false;
      optOut();
    } else {
      cb.checked = !!S.settings.telemetry;
    }
  }

  function initTelemetry() {
    const S = CIAT.state;
    const cb = document.getElementById("telemetryToggle");
    if (cb) {
      if (S.settings.offline) S.settings.telemetry = false;
      cb.checked = !S.settings.offline && !!S.settings.telemetry;
      if (cb.checked) loadPosthog();
      cb.addEventListener("change", () => {
        if (S.settings.offline) {
          cb.checked = false;
          return;
        }
        setTelemetryEnabled(cb.checked);
      });
    }
    syncTelemetryUI();
  }

  CIAT.telemetry = { initTelemetry, syncTelemetryUI, setTelemetryEnabled, optOut };
})();
