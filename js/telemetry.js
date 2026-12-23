(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  const GA_MEASUREMENT_ID = "G-9NWM3Z7126";

  function loadGA4() {
    if (!GA_MEASUREMENT_ID) return;
    if (CIAT.state.gaLoaded || window.gtag) return;
    CIAT.state.gaLoaded = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID, {
      anonymize_ip: true
    });

    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_MEASUREMENT_ID);
    document.head.appendChild(s);
  }

  function optOut() {
    if (!GA_MEASUREMENT_ID) return;
    window["ga-disable-" + GA_MEASUREMENT_ID] = true;
  }

  function enableTracking() {
    if (!GA_MEASUREMENT_ID) return;
    window["ga-disable-" + GA_MEASUREMENT_ID] = false;
    loadGA4();
  }

  function setTelemetryEnabled(enabled) {
    const S = CIAT.state;
    if (S.settings.offline) enabled = false;
    S.settings.telemetry = !!enabled;
    CIAT.persistence.saveSettings();
    if (enabled) enableTracking();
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
      if (cb.checked) enableTracking();
      else optOut();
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
